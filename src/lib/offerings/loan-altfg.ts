import 'server-only';

import { Entity, OfferingRegime, Operation, TransactionType } from '@prisma/client';
import { startOfDay } from 'date-fns';
import { createAuditEntry, getLenderContext } from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { type LoanFormData, UNKNOWN_VERSION } from '@/lib/schemas/loan';
import { findOfferingForSignDateUnsafe } from './assign-loans-to-offerings';
import { savingsPlanExceedsTwelveMonths } from './loan-altfg-checks';

type ExistingLoan = {
  amount: number;
  signDate: Date;
  offeringId: string | null;
  transactions: { type: TransactionType }[];
};

export type LoanAltfgValues = {
  offeringId: string | null;
  investorDeclaration: boolean;
  investorDeclarationGround: LoanFormData['investorDeclarationGround'];
  investorDeclarationForm: LoanFormData['investorDeclarationForm'];
  investorDeclarationDate: Date | null;
};

export type PendingProof = {
  versionId: string | null;
  deliveredAt: Date;
  channel: NonNullable<LoanFormData['proofChannel']>;
  evidence: NonNullable<LoanFormData['proofEvidence']>;
};

/**
 * Checks and resolves the AltFG part of a Kredit in an AltFG project: the Emission (by signing
 * date unless chosen by hand), the Ansparvertrag limit (§ 3a Abs 3), top-ups as new Kredite,
 * the Anlegererklärung and a new Zustellnachweis.
 */
export async function resolveLoanAltfgUnsafe({
  projectId,
  data,
  existing,
}: {
  projectId: string;
  data: LoanFormData;
  existing?: ExistingLoan;
}): Promise<
  { fieldErrors: Partial<Record<keyof LoanFormData, string>> } | { values: LoanAltfgValues; proof: PendingProof | null }
> {
  const signDate = data.signDate ?? new Date();

  // A top-up is a new Kredit: the Kreditbetrag can only be raised before the first Einzahlung.
  // Kredite signed before "AltFG-Compliance ab" stay correctable, as the warnings skip them too.
  if (
    existing &&
    data.amount > existing.amount &&
    existing.transactions.some((transaction) => transaction.type === TransactionType.DEPOSIT) &&
    (await isUnderAltfgUnsafe(projectId, existing.signDate))
  ) {
    return { fieldErrors: { amount: 'error.loan.altfgTopUpNeedsNewLoan' } };
  }

  let offeringId: string | null = null;
  if (data.offeringId) {
    const offering = await db.offering.findFirst({ where: { id: data.offeringId, projectId }, select: { id: true } });
    if (!offering) return { fieldErrors: { offeringId: 'error.offering.notFound' } };
    offeringId = offering.id;
  } else {
    // No Emission chosen (a new Kredit, or the choice was cleared): by the signing date.
    offeringId = (await findOfferingForSignDateUnsafe(projectId, signDate))?.id ?? null;
  }

  if (offeringId && savingsPlanExceedsTwelveMonths({ ...data, signDate })) {
    return { fieldErrors: { savingsDepositCount: 'error.loan.altfgSavingsTooLong' } };
  }

  // A Zustellnachweis only for an Emission with Infopaket, naming one of its valid versions.
  let proof: PendingProof | null = null;
  if (
    offeringId &&
    data.proofDeliveredAt &&
    data.proofChannel &&
    data.proofEvidence &&
    data.proofVersionId &&
    (await offeringHasInformationPackageUnsafe(offeringId))
  ) {
    let versionId: string | null = null;
    if (data.proofVersionId !== UNKNOWN_VERSION) {
      const version = await db.informationPackageVersion.findFirst({
        where: { id: data.proofVersionId, offeringId, validFrom: { not: null } },
        select: { id: true },
      });
      if (!version) return { fieldErrors: { proofVersionId: 'error.informationPackage.notFound' } };
      versionId = version.id;
    }
    proof = { versionId, deliveredAt: data.proofDeliveredAt, channel: data.proofChannel, evidence: data.proofEvidence };
  }

  return {
    values: {
      offeringId,
      investorDeclaration: data.investorDeclaration,
      investorDeclarationGround: data.investorDeclaration ? (data.investorDeclarationGround ?? null) : null,
      investorDeclarationForm: data.investorDeclaration ? (data.investorDeclarationForm ?? null) : null,
      investorDeclarationDate: data.investorDeclaration ? signDate : null,
    },
    proof,
  };
}

async function offeringHasInformationPackageUnsafe(offeringId: string) {
  const offering = await db.offering.findUnique({ where: { id: offeringId }, select: { regime: true } });
  return offering?.regime === OfferingRegime.WITH_INFORMATION_PACKAGE;
}

/** Whether a Kredit signed on signDate falls under the project's AltFG rules ("AltFG-Compliance ab"). */
async function isUnderAltfgUnsafe(projectId: string, signDate: Date) {
  const configuration = await db.configuration.findFirst({
    where: { project: { id: projectId } },
    select: { altfgComplianceFrom: true },
  });
  const from = configuration?.altfgComplianceFrom;
  return !from || signDate >= startOfDay(from);
}

/** Records a Zustellnachweis for a Kredit and logs it. */
export async function createProofOfDeliveryUnsafe({
  loan,
  proof,
  userId,
}: {
  loan: { id: string; loanNumber: number; lender: Parameters<typeof getLenderContext>[0] };
  proof: PendingProof;
  userId: string;
}) {
  const created = await db.proofOfDelivery.create({
    data: {
      loanId: loan.id,
      versionId: proof.versionId,
      deliveredAt: proof.deliveredAt,
      channel: proof.channel,
      evidence: proof.evidence,
      createdById: userId,
    },
  });
  await createAuditEntry(db, {
    entity: Entity.proof_of_delivery,
    operation: Operation.CREATE,
    primaryKey: created.id,
    before: {},
    after: {
      versionId: created.versionId,
      deliveredAt: created.deliveredAt,
      channel: created.channel,
      evidence: created.evidence,
    },
    context: { ...getLenderContext(loan.lender), loan: { id: loan.id, loanNumber: loan.loanNumber } },
    projectId: loan.lender.projectId,
  });
  invalidateDashboardWidgetResultsCache(loan.lender.projectId);
  return created;
}
