import 'server-only';

import {
  computeAltfgTotals,
  evaluateAltfgLimits,
  isOfferingOpen,
  offeringIntake,
  pickOfferingForSignDate,
} from '@/lib/calculations/altfg-limits';
import { db } from '@/lib/db';
import { versionValidOn } from '@/lib/information-packages/version-state';
import { loadAltfgInputsUnsafe } from './load-altfg-inputs';

type Params = {
  projectId: string;
  lenderId: string;
  loanId?: string | null;
  signDate: Date;
  amount: number;
  offeringId?: string | null;
};

/**
 * What the Kredit form needs for its AltFG section: the Emission (chosen, or by signing date),
 * its versions, the Kredit's Zustellnachweise, the Kreditgeber*in's Kredite for the €5,000
 * limit, and the limits with this Kredit counted.
 */
export async function getLoanAltfgContextUnsafe({ projectId, lenderId, loanId, signDate, amount, offeringId }: Params) {
  const [configuration, lender, offerings, existingLoan] = await Promise.all([
    db.configuration.findFirstOrThrow({
      where: { project: { id: projectId } },
      select: { altfgComplianceFrom: true, altfgDefaultEvidence: true, altfgDefaultDeclarationForm: true },
    }),
    db.lender.findFirst({
      where: { id: lenderId, projectId },
      select: {
        isConsumer: true,
        loans: { select: { id: true, offeringId: true, lenderId: true, signDate: true, amount: true } },
      },
    }),
    db.offering.findMany({
      where: { projectId },
      orderBy: { number: 'asc' },
      include: {
        packageVersions: { select: { id: true, number: true, validFrom: true }, orderBy: { number: 'desc' } },
      },
    }),
    loanId
      ? db.loan.findFirst({
          where: { id: loanId, lender: { projectId } },
          select: {
            proofsOfDelivery: {
              orderBy: { deliveredAt: 'desc' },
              select: {
                id: true,
                versionId: true,
                deliveredAt: true,
                channel: true,
                evidence: true,
                batchId: true,
                version: { select: { number: true } },
                file: { select: { id: true, name: true } },
              },
            },
          },
        })
      : null,
  ]);
  if (!lender) throw new Error('error.lender.notFound');

  // The form holds the Kredit's Emission; once cleared, saving picks one by the signing date.
  const offering = offeringId
    ? (offerings.find((candidate) => candidate.id === offeringId) ?? null)
    : pickOfferingForSignDate(offerings, signDate);

  const { offerings: limitOfferings, loans } = await loadAltfgInputsUnsafe(projectId, signDate);
  const withThisLoan = [
    ...loans.filter((loan) => loan.id !== loanId),
    ...(offering ? [{ id: loanId ?? 'new', offeringId: offering.id, lenderId, signDate, amount, paidIn: amount }] : []),
  ];
  const limits = evaluateAltfgLimits(
    computeAltfgTotals({ offerings: limitOfferings, loans: withThisLoan, asOf: signDate }),
  );

  return {
    offerings: offerings.map(({ packageVersions: _versions, ...rest }) => rest),
    offering: offering
      ? {
          id: offering.id,
          number: offering.number,
          name: offering.name,
          offerStart: offering.offerStart,
          offerEnd: offering.offerEnd,
          regime: offering.regime,
          maximumAmount: offering.maximumAmount,
          versions: offering.packageVersions,
          intakeWithLoan: offeringIntake(offering.id, withThisLoan),
        }
      : null,
    validVersion: offering ? versionValidOn(offering.packageVersions, signDate) : null,
    proofs: existingLoan?.proofsOfDelivery ?? [],
    lenderIsConsumer: lender.isConsumer,
    lenderLoans: lender.loans,
    complianceFrom: configuration.altfgComplianceFrom,
    defaultEvidence: configuration.altfgDefaultEvidence,
    defaultDeclarationForm: configuration.altfgDefaultDeclarationForm,
    limits,
    /** Open Emissionen count with their whole Höchstbetrag (ADR 0018); the warnings name them. */
    openOfferings: limitOfferings
      .filter((candidate) => isOfferingOpen(candidate, signDate))
      .map((candidate) => ({ name: candidate.name, maximumAmount: candidate.maximumAmount })),
  };
}

export type LoanAltfgContext = Awaited<ReturnType<typeof getLoanAltfgContextUnsafe>>;
