import 'server-only';

import { db } from '@/lib/db';
import { projectHasAltfgComplianceUnsafe } from '@/lib/templates/altfg-template-visibility';

/** Throws unless the project has AltFG-Compliance switched on. */
export async function requireAltfgComplianceUnsafe(projectId: string) {
  if (!(await projectHasAltfgComplianceUnsafe(projectId))) {
    throw new Error('error.offering.altfgDisabled');
  }
}

/** The Emission, only if it belongs to the project; throws otherwise. */
export async function getOfferingInProjectUnsafe(projectId: string, offeringId: string) {
  const offering = await db.offering.findFirst({ where: { id: offeringId, projectId } });
  if (!offering) {
    throw new Error('error.offering.notFound');
  }
  return offering;
}

/** The Emission, only if it belongs to the project; null otherwise. */
export async function findOfferingInProjectUnsafe(projectId: string, offeringId: string) {
  return db.offering.findFirst({ where: { id: offeringId, projectId } });
}

/** The Vertragsdaten of an Emission's Kredite. */
export async function getOfferingLoanSignDatesUnsafe(offeringId: string) {
  const loans = await db.loan.findMany({ where: { offeringId }, select: { signDate: true } });
  return loans.map((loan) => loan.signDate);
}
