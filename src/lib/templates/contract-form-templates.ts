import 'server-only';

import type { Prisma } from '@prisma/client';
import { isOfferingOpen } from '@/lib/calculations/altfg-limits';
import { db } from '@/lib/db';
import { altfgSystemTemplateWhere } from '@/lib/templates/altfg-system-templates';
import { projectHasAltfgComplianceUnsafe } from '@/lib/templates/altfg-template-visibility';
import { STARTER_TEMPLATE_SYSTEM_KEYS } from '@/lib/templates/starter-template-system-keys';

/** LOAN documents of the project (its own and the global ones) that the project may use. */
async function loanDocumentWhereUnsafe(projectId: string): Promise<Prisma.CommunicationTemplateWhereInput> {
  const altfgCompliance = await projectHasAltfgComplianceUnsafe(projectId);
  return {
    OR: [{ projectId }, { isGlobal: true }],
    dataset: 'LOAN',
    type: 'DOCUMENT',
    AND: [
      { OR: [{ systemKey: null }, { systemKey: { notIn: [...STARTER_TEMPLATE_SYSTEM_KEYS] } }] },
      altfgSystemTemplateWhere(altfgCompliance),
    ],
  };
}

/** A design can be printed as a form when it has at least one Formularfeld. */
const hasFormField = (design: unknown) => JSON.stringify(design ?? null).includes('"type":"FormField"');

/**
 * What the contract-form dialog offers (caller checks access to the project): the LOAN documents with
 * Formularfelder (a project's own copy of a system template replaces the global one), the Emissionen
 * and the Kreditvorlagen.
 */
export async function getContractFormOptionsUnsafe(projectId: string) {
  const today = new Date();
  const [templates, offerings, loanTemplates] = await Promise.all([
    db.communicationTemplate.findMany({
      where: await loanDocumentWhereUnsafe(projectId),
      select: { id: true, name: true, systemKey: true, projectId: true, designJson: true },
      orderBy: [{ isGlobal: 'desc' }, { name: 'asc' }],
    }),
    db.offering.findMany({
      where: { projectId },
      orderBy: { number: 'desc' },
      select: { id: true, number: true, name: true, isPreferred: true, offerStart: true, offerEnd: true },
    }),
    db.loanTemplate.findMany({
      where: { configuration: { project: { id: projectId } } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, isDefault: true },
    }),
  ]);

  return {
    templates: templates
      .filter(
        (template) =>
          !templates.some(
            (other) =>
              other.id !== template.id &&
              other.systemKey === template.systemKey &&
              !!other.projectId &&
              !template.projectId,
          ),
      )
      .filter((template) => hasFormField(template.designJson))
      .map(({ id, name }) => ({ id, name })),
    offerings: offerings.map(({ offerStart, offerEnd, ...offering }) => ({
      ...offering,
      isOpen: isOfferingOpen({ offerStart, offerEnd }, today),
    })),
    loanTemplates,
  };
}

/** The LOAN document if the project may print it as a form, else null. */
export async function findContractFormTemplateUnsafe(projectId: string, templateId: string) {
  const template = await db.communicationTemplate.findFirst({
    where: { id: templateId, ...(await loanDocumentWhereUnsafe(projectId)) },
  });
  return template && hasFormField(template.designJson) ? template : null;
}
