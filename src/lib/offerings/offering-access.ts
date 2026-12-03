import 'server-only';

import { db } from '@/lib/db';

/** Throws unless the project has AltFG-Compliance switched on. */
export async function requireAltfgComplianceUnsafe(projectId: string) {
  const project = await db.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { configuration: { select: { altfgCompliance: true } } },
  });
  if (!project.configuration.altfgCompliance) {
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
