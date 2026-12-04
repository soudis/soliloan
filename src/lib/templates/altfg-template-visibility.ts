import 'server-only';

import { db } from '@/lib/db';
import { isAltfgSystemTemplateKey } from '@/lib/templates/altfg-system-templates';

/** Whether the project has AltFG on (caller checks access to the project), so its Verwalter*innen may see and use the AltFG system templates. */
export async function projectHasAltfgComplianceUnsafe(projectId: string | null | undefined): Promise<boolean> {
  if (!projectId) return false;
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { configuration: { select: { altfgCompliance: true } } },
  });
  return project?.configuration.altfgCompliance === true;
}

/** False for an AltFG system template used in a project without AltFG; true for every other template. */
export async function isSystemTemplateAvailableInProjectUnsafe(
  systemKey: string | null | undefined,
  projectId: string | null | undefined,
): Promise<boolean> {
  if (!isAltfgSystemTemplateKey(systemKey)) return true;
  return projectHasAltfgComplianceUnsafe(projectId);
}
