import 'server-only';

import type { AltfgLoan } from '@/lib/calculations/altfg-limits';
import { calculateLoanFields } from '@/lib/calculations/loan-calculations';
import { db } from '@/lib/db';
import type { LoanWithRelations } from '@/types/loans';

/**
 * Everything the AltFG limits need for one project: its Emissionen, and every Kredit in an
 * Emission with its Kreditbetrag and its Kontostand on asOf (ADR 0018). With
 * `withoutOffering`, also the Kredite without an Emission (to forecast their assignment).
 */
export async function loadAltfgInputsUnsafe(projectId: string, asOf: Date, { withoutOffering = false } = {}) {
  const [offerings, loans] = await Promise.all([
    db.offering.findMany({
      where: { projectId },
      orderBy: { number: 'asc' },
      include: { _count: { select: { loans: true, packageVersions: true } } },
    }),
    db.loan.findMany({
      where: { lender: { projectId }, ...(!withoutOffering && { offeringId: { not: null } }) },
      include: {
        transactions: true,
        lender: {
          include: {
            project: { include: { configuration: { select: { interestMethod: true, interestChangeoverYear: true } } } },
          },
        },
      },
    }),
  ]);

  const altfgLoans: AltfgLoan[] = loans.map((loan) => ({
    id: loan.id,
    offeringId: loan.offeringId,
    lenderId: loan.lenderId,
    signDate: loan.signDate,
    amount: loan.amount,
    balance: loan.signDate > asOf ? 0 : kontostandOn(loan as unknown as LoanWithRelations, asOf),
  }));

  return { offerings, loans: altfgLoans };
}

/** The calculation reads only the Zahlungen, the interest terms and the project's Zinsmethode. */
function kontostandOn(loan: LoanWithRelations, asOf: Date) {
  return calculateLoanFields(
    { ...loan, notes: [], files: [], lender: { ...loan.lender, notes: [], files: [] } },
    { toDate: asOf },
  ).balance;
}
