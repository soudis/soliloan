import 'server-only';

import { pickOfferingForSignDate } from '@/lib/calculations/altfg-limits';
import { db } from '@/lib/db';

/**
 * Gives every Kredit without an Emission the Emission whose offer period contains its signing
 * date. Kredite that already have an Emission are never moved. Returns how many were assigned.
 */
export async function assignLoansWithoutOfferingUnsafe(projectId: string): Promise<number> {
  const [offerings, loans] = await Promise.all([
    db.offering.findMany({
      where: { projectId },
      select: { id: true, offerStart: true, offerEnd: true, isPreferred: true },
    }),
    db.loan.findMany({ where: { lender: { projectId }, offeringId: null }, select: { id: true, signDate: true } }),
  ]);
  if (offerings.length === 0 || loans.length === 0) return 0;

  const loanIdsByOffering = new Map<string, string[]>();
  for (const loan of loans) {
    const offering = pickOfferingForSignDate(offerings, loan.signDate);
    if (!offering) continue;
    loanIdsByOffering.set(offering.id, [...(loanIdsByOffering.get(offering.id) ?? []), loan.id]);
  }

  let assigned = 0;
  for (const [offeringId, loanIds] of loanIdsByOffering) {
    const result = await db.loan.updateMany({ where: { id: { in: loanIds }, offeringId: null }, data: { offeringId } });
    assigned += result.count;
  }
  return assigned;
}

/** The Emission a new Kredit gets by its signing date, or null. */
export async function findOfferingForSignDateUnsafe(projectId: string, signDate: Date) {
  const offerings = await db.offering.findMany({
    where: { projectId },
    select: { id: true, offerStart: true, offerEnd: true, isPreferred: true },
  });
  return pickOfferingForSignDate(offerings, signDate);
}

/** After Kredite were created in bulk (an Import): assign them in AltFG projects. */
export async function assignLoansIfAltfgUnsafe(projectId: string): Promise<number> {
  const configuration = await db.configuration.findFirst({
    where: { project: { id: projectId } },
    select: { altfgCompliance: true },
  });
  return configuration?.altfgCompliance ? assignLoansWithoutOfferingUnsafe(projectId) : 0;
}
