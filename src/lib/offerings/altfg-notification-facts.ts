import 'server-only';

import { computeAltfgTotals, evaluateAltfgLimits, isOfferingOpen } from '@/lib/calculations/altfg-limits';
import type { AltfgNotificationFacts } from '@/lib/dashboard/notifications/notification-extras';
import { db } from '@/lib/db';
import { loadAltfgInputsUnsafe } from './load-altfg-inputs';
import { checkLoanAltfg } from './loan-altfg-checks';

/** Counts for the AltFG Benachrichtigungen of a project, or null when AltFG-Compliance is off. */
export async function loadAltfgNotificationFactsUnsafe(projectId: string): Promise<AltfgNotificationFacts | null> {
  const configuration = await db.configuration.findFirst({
    where: { project: { id: projectId } },
    select: { altfgCompliance: true, altfgComplianceFrom: true },
  });
  if (!configuration?.altfgCompliance) return null;

  const today = new Date();
  const [{ offerings: limitOfferings, loans: limitLoans }, offerings, loans] = await Promise.all([
    loadAltfgInputsUnsafe(projectId, today),
    db.offering.findMany({
      where: { projectId },
      include: { packageVersions: { select: { id: true, number: true, validFrom: true } } },
    }),
    db.loan.findMany({
      where: { lender: { projectId } },
      select: {
        id: true,
        lenderId: true,
        offeringId: true,
        signDate: true,
        amount: true,
        investorDeclaration: true,
        lender: { select: { isConsumer: true } },
        proofsOfDelivery: { select: { versionId: true, deliveredAt: true } },
      },
    }),
  ]);

  const limits = evaluateAltfgLimits(computeAltfgTotals({ offerings: limitOfferings, loans: limitLoans, asOf: today }));
  const openWithoutPackage = offerings.some(
    (offering) => offering.regime === 'WITHOUT_INFORMATION_PACKAGE' && isOfferingOpen(offering, today),
  );
  const limitIssues =
    (limits.twelveMonths.status !== 'ok' ? 1 : 0) +
    (limits.outstanding.status !== 'ok' ? 1 : 0) +
    (openWithoutPackage && limits.informationPackage.status !== 'ok' ? 1 : 0);

  const facts: AltfgNotificationFacts = {
    limitIssues,
    loansWithoutOffering: 0,
    outsidePeriod: 0,
    proofIssues: 0,
    declarationIssues: 0,
  };
  const offeringById = new Map(offerings.map((offering) => [offering.id, offering]));
  for (const loan of loans) {
    const offering = loan.offeringId ? offeringById.get(loan.offeringId) : undefined;
    const issues = checkLoanAltfg({
      loan,
      offering: offering ? { ...offering, versions: offering.packageVersions } : null,
      proofs: loan.proofsOfDelivery,
      lenderIsConsumer: loan.lender.isConsumer,
      lenderLoans: loans.filter((other) => other.lenderId === loan.lenderId),
      complianceFrom: configuration.altfgComplianceFrom,
    });
    if (issues.includes('withoutOffering')) facts.loansWithoutOffering += 1;
    if (issues.includes('outsidePeriod')) facts.outsidePeriod += 1;
    if (issues.some((issue) => issue === 'missingProof' || issue === 'lateProof' || issue === 'outdatedProof')) {
      facts.proofIssues += 1;
    }
    if (issues.includes('missingDeclaration')) facts.declarationIssues += 1;
  }
  return facts;
}
