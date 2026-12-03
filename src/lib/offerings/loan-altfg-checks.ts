import { addMonths, endOfDay, startOfDay } from 'date-fns';
import { ALTFG_INVESTOR_LIMIT, investorAmountInOffering } from '@/lib/calculations/altfg-limits';
import { versionValidOn } from '@/lib/information-packages/version-state';
import { resolveSavingsLastDepositDate } from '@/lib/loans/savings-contract';

export type LoanCheckOffering = {
  id: string;
  offerStart: Date;
  offerEnd: Date | null;
  regime: 'WITHOUT_INFORMATION_PACKAGE' | 'WITH_INFORMATION_PACKAGE';
  versions: { id: string; number: number; validFrom: Date | null }[];
};

export type LoanCheckProof = {
  versionId: string | null;
  deliveredAt: Date;
};

export type LoanCheckInput = {
  loan: {
    id: string;
    lenderId: string;
    signDate: Date;
    amount: number;
    investorDeclaration: boolean;
  };
  offering: LoanCheckOffering | null;
  proofs: LoanCheckProof[];
  lenderIsConsumer: boolean;
  /** All Kredite of the Kreditgeber*in, including this one, for the €5,000 limit. */
  lenderLoans: { id: string; offeringId: string | null; lenderId: string; signDate: Date; amount: number }[];
  /** "AltFG-Compliance ab": per-Kredit warnings only for Kredite signed on or after this day. */
  complianceFrom: Date | null;
};

export type LoanAltfgIssue =
  | 'withoutOffering'
  | 'outsidePeriod'
  | 'missingProof'
  | 'lateProof'
  | 'outdatedProof'
  | 'missingDeclaration';

/**
 * The AltFG warnings for one Kredit. The Zustellnachweis checks apply only to Emissionen with
 * an Infopaket; all per-Kredit checks only from the "ab" date of the project.
 */
export function checkLoanAltfg(input: LoanCheckInput): LoanAltfgIssue[] {
  const { loan, offering, proofs } = input;
  const issues: LoanAltfgIssue[] = [];
  if (input.complianceFrom && loan.signDate < startOfDay(input.complianceFrom)) return issues;

  if (!offering) return ['withoutOffering'];

  if (
    loan.signDate < startOfDay(offering.offerStart) ||
    (offering.offerEnd !== null && loan.signDate > endOfDay(offering.offerEnd))
  ) {
    issues.push('outsidePeriod');
  }

  if (offering.regime === 'WITH_INFORMATION_PACKAGE') {
    const signedBy = endOfDay(loan.signDate);
    const timely = proofs.filter((proof) => proof.deliveredAt <= signedBy);
    if (proofs.length === 0) {
      issues.push('missingProof');
    } else if (timely.length === 0) {
      issues.push('lateProof');
    } else {
      const valid = versionValidOn(offering.versions, loan.signDate);
      const numberOf = (versionId: string | null) =>
        offering.versions.find((version) => version.id === versionId)?.number ?? null;
      const outdated =
        valid !== null &&
        timely.every((proof) => {
          const number = numberOf(proof.versionId);
          return number !== null && number < valid.number;
        });
      if (outdated) issues.push('outdatedProof');
    }
  }

  if (input.lenderIsConsumer && !loan.investorDeclaration) {
    const total = investorAmountInOffering({
      loans: [...input.lenderLoans.filter((other) => other.id !== loan.id), { ...loan, offeringId: offering.id }],
      lenderId: loan.lenderId,
      offeringId: offering.id,
      asOf: loan.signDate,
    });
    if (total > ALTFG_INVESTOR_LIMIT) issues.push('missingDeclaration');
  }

  return issues;
}

/**
 * AltFG § 3a Abs 3: no instalments over more than twelve months. True when the last deposit of
 * an Ansparvertrag falls later than twelve months after the signing date.
 */
export function savingsPlanExceedsTwelveMonths(loan: {
  isSavingsContract: boolean;
  signDate: Date;
  savingsFirstDepositDate?: Date | null;
  savingsLastDepositDate?: Date | null;
  savingsDepositCount?: number | null;
}): boolean {
  if (!loan.isSavingsContract) return false;
  const last = resolveSavingsLastDepositDate(
    loan.savingsFirstDepositDate,
    loan.savingsLastDepositDate,
    loan.savingsDepositCount,
    loan.signDate,
  );
  return last !== null && startOfDay(last) > endOfDay(addMonths(loan.signDate, 12));
}
