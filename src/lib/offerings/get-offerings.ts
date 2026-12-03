import 'server-only';

import {
  computeAltfgTotals,
  evaluateAltfgLimits,
  isOfferingOpen,
  offeringIntake,
} from '@/lib/calculations/altfg-limits';
import { db } from '@/lib/db';
import { loadAltfgInputsUnsafe } from './load-altfg-inputs';

/** The Emissionen of a project with their intake, plus the project's AltFG totals today. */
export async function getOfferingsOverviewUnsafe(projectId: string) {
  const today = new Date();
  const [{ offerings, loans }, loansWithoutOffering] = await Promise.all([
    loadAltfgInputsUnsafe(projectId, today),
    db.loan.count({ where: { lender: { projectId }, offeringId: null } }),
  ]);
  const totals = computeAltfgTotals({ offerings, loans, asOf: today });

  return {
    offerings: offerings.map((offering) => ({
      id: offering.id,
      number: offering.number,
      name: offering.name,
      offerStart: offering.offerStart,
      offerEnd: offering.offerEnd,
      minimumAmount: offering.minimumAmount,
      maximumAmount: offering.maximumAmount,
      regime: offering.regime,
      isPreferred: offering.isPreferred,
      isOpen: isOfferingOpen(offering, today),
      loanCount: offering._count.loans,
      versionCount: offering._count.packageVersions,
      intake: offeringIntake(offering.id, loans),
    })),
    totals,
    limits: evaluateAltfgLimits(totals),
    loansWithoutOffering,
  };
}

export type OfferingsOverview = Awaited<ReturnType<typeof getOfferingsOverviewUnsafe>>;
export type OfferingOverviewRow = OfferingsOverview['offerings'][number];

/** The Emissionen to choose from in the Kredit form. */
export async function getOfferingOptionsUnsafe(projectId: string) {
  return db.offering.findMany({
    where: { projectId },
    orderBy: { number: 'asc' },
    select: { id: true, number: true, name: true, offerStart: true, offerEnd: true, isPreferred: true, regime: true },
  });
}
