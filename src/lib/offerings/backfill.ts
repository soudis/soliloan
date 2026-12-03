import 'server-only';

import {
  type DeliveryChannel,
  type DeliveryEvidence,
  Entity,
  type InvestorDeclarationGround,
  Operation,
} from '@prisma/client';
import { endOfDay, startOfDay } from 'date-fns';
import { revalidatePath } from 'next/cache';
import { createAuditEntry } from '@/lib/audit-trail';
import { ALTFG_INVESTOR_LIMIT, investorAmountInOffering } from '@/lib/calculations/altfg-limits';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { versionValidOn } from '@/lib/information-packages/version-state';
import { requireAltfgComplianceUnsafe } from './offering-access';

export type BackfillInput = {
  projectId: string;
  description: string;
  signDateFrom: Date;
  signDateTo: Date;
  offeringId?: string | null;
  proof: { channel: DeliveryChannel; evidence: DeliveryEvidence } | null;
  declaration: { ground: InvestorDeclarationGround } | null;
};

/**
 * Which Kredite a bulk entry ("nachtragen") would touch: Kredite in an Emission, signed in the
 * date range, that have no Zustellnachweis yet, and Kredite of Verbraucher*innen above €5,000
 * per Emission within twelve months that have no Anlegererklärung yet. Nothing more is claimed
 * than the paper shows: Kredite below the limit get no Anlegererklärung.
 */
async function planBackfillUnsafe(input: BackfillInput) {
  const from = startOfDay(input.signDateFrom);
  const to = endOfDay(input.signDateTo);
  const [loans, offerings] = await Promise.all([
    db.loan.findMany({
      where: {
        lender: { projectId: input.projectId },
        offeringId: input.offeringId ? input.offeringId : { not: null },
        signDate: { gte: from, lte: to },
      },
      select: {
        id: true,
        lenderId: true,
        offeringId: true,
        signDate: true,
        amount: true,
        investorDeclaration: true,
        lender: { select: { isConsumer: true } },
        _count: { select: { proofsOfDelivery: true } },
      },
    }),
    db.offering.findMany({
      where: { projectId: input.projectId },
      select: { id: true, regime: true, packageVersions: { select: { id: true, number: true, validFrom: true } } },
    }),
  ]);
  const allLenderLoans = await db.loan.findMany({
    where: { lenderId: { in: [...new Set(loans.map((loan) => loan.lenderId))] } },
    select: { id: true, lenderId: true, offeringId: true, signDate: true, amount: true },
  });
  const offeringById = new Map(offerings.map((offering) => [offering.id, offering]));

  const proofs = input.proof
    ? loans
        .filter((loan) => loan._count.proofsOfDelivery === 0)
        .filter((loan) => offeringById.get(loan.offeringId ?? '')?.regime === 'WITH_INFORMATION_PACKAGE')
        .map((loan) => {
          const versions = offeringById.get(loan.offeringId ?? '')?.packageVersions ?? [];
          return {
            loanId: loan.id,
            signDate: loan.signDate,
            versionId: versionValidOn(versions, loan.signDate)?.id ?? null,
          };
        })
    : [];

  const declarations = input.declaration
    ? loans
        .filter((loan) => loan.lender.isConsumer && !loan.investorDeclaration && loan.offeringId)
        .filter(
          (loan) =>
            investorAmountInOffering({
              loans: allLenderLoans,
              lenderId: loan.lenderId,
              offeringId: loan.offeringId ?? '',
              asOf: loan.signDate,
            }) > ALTFG_INVESTOR_LIMIT,
        )
        .map((loan) => ({ loanId: loan.id, signDate: loan.signDate }))
    : [];

  return { proofs, declarations };
}

export async function previewBackfillUnsafe(input: BackfillInput) {
  await requireAltfgComplianceUnsafe(input.projectId);
  const plan = await planBackfillUnsafe(input);
  return {
    proofCount: plan.proofs.length,
    unknownVersionCount: plan.proofs.filter((proof) => proof.versionId === null).length,
    declarationCount: plan.declarations.length,
  };
}

/** Records the planned Zustellnachweise and Anlegererklärungen as one batch, marked "nachgetragen". */
export async function runBackfillUnsafe(input: BackfillInput & { userId: string }) {
  await requireAltfgComplianceUnsafe(input.projectId);
  const plan = await planBackfillUnsafe(input);
  if (plan.proofs.length === 0 && plan.declarations.length === 0) {
    return { proofCount: 0, declarationCount: 0 };
  }

  const batch = await db.$transaction(async (tx) => {
    const created = await tx.backfillBatch.create({
      data: {
        projectId: input.projectId,
        description: input.description,
        signDateFrom: startOfDay(input.signDateFrom),
        signDateTo: endOfDay(input.signDateTo),
        offeringId: input.offeringId ?? null,
        createdById: input.userId,
      },
    });
    if (input.proof && plan.proofs.length > 0) {
      await tx.proofOfDelivery.createMany({
        data: plan.proofs.map((proof) => ({
          loanId: proof.loanId,
          versionId: proof.versionId,
          deliveredAt: proof.signDate,
          channel: input.proof?.channel ?? 'IN_PERSON',
          evidence: input.proof?.evidence ?? 'NONE',
          batchId: created.id,
          createdById: input.userId,
        })),
      });
    }
    if (input.declaration) {
      for (const declaration of plan.declarations) {
        await tx.loan.update({
          where: { id: declaration.loanId },
          data: {
            investorDeclaration: true,
            investorDeclarationGround: input.declaration.ground,
            investorDeclarationDate: declaration.signDate,
            investorDeclarationBatchId: created.id,
          },
        });
      }
    }
    return created;
  });

  await createAuditEntry(db, {
    entity: Entity.proof_of_delivery,
    operation: Operation.CREATE,
    primaryKey: batch.id,
    before: {},
    after: {
      proofCount: plan.proofs.length,
      declarationCount: plan.declarations.length,
      signDateFrom: batch.signDateFrom,
      signDateTo: batch.signDateTo,
      ...(input.proof && { channel: input.proof.channel, evidence: input.proof.evidence }),
      ...(input.declaration && { ground: input.declaration.ground }),
    },
    context: {
      backfillBatch: {
        id: batch.id,
        description: batch.description,
        loanCount: new Set([...plan.proofs, ...plan.declarations].map((entry) => entry.loanId)).size,
      },
    },
    projectId: input.projectId,
  });

  revalidatePath('/offerings');
  revalidatePath('/loans/list');
  invalidateDashboardWidgetResultsCache(input.projectId);
  return { proofCount: plan.proofs.length, declarationCount: plan.declarations.length };
}
