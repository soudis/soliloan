import 'server-only';

import { type AltfgLoan, altfgPaidIn } from '@/lib/calculations/altfg-limits';
import { db } from '@/lib/db';

/**
 * Everything the AltFG limits need for one project: its Emissionen, and every Kredit in an
 * Emission with its Kreditbetrag and what it counts towards €5M on asOf (ADR 0018). With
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
      include: { transactions: { select: { type: true, date: true, amount: true } } },
    }),
  ]);

  const altfgLoans: AltfgLoan[] = loans.map((loan) => ({
    id: loan.id,
    offeringId: loan.offeringId,
    lenderId: loan.lenderId,
    signDate: loan.signDate,
    amount: loan.amount,
    paidIn: altfgPaidIn(loan.transactions, asOf),
  }));

  return { offerings, loans: altfgLoans };
}
