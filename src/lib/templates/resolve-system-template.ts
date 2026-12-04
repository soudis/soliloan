import type { TemplateType } from '@prisma/client';

import { db } from '@/lib/db';
import { isSystemTemplateAvailableInProjectUnsafe } from '@/lib/templates/altfg-template-visibility';
import { generateEmailHtml } from '@/lib/templates/email-generator';
import { processHtmlTemplate } from '@/lib/templates/template-processor';

/**
 * Resolve a system template (an email unless `type` says otherwise) by systemKey, preferring a
 * project-specific override over the global row. Returns null if no template is found or the
 * design is empty, and for an AltFG system template when the project has AltFG off.
 */
export async function resolveSystemTemplate(
  systemKey: string,
  projectId?: string | null,
  type: TemplateType = 'EMAIL',
) {
  if (!(await isSystemTemplateAvailableInProjectUnsafe(systemKey, projectId))) return null;

  const rows = await db.communicationTemplate.findMany({
    where: {
      systemKey,
      isSystem: true,
      type,
      ...(projectId ? { OR: [{ projectId }, { projectId: null }] } : { projectId: null }),
    },
    select: {
      id: true,
      designJson: true,
      dataset: true,
      projectId: true,
      subjectOrFilename: true,
      name: true,
    },
    orderBy: { projectId: 'asc' },
  });

  // Project row sorts before null (asc), so prefer the first non-null projectId match
  const projectRow = rows.find((r) => r.projectId !== null);
  return projectRow ?? rows[0] ?? null;
}

/** Global system email only (`projectId` null). Forum digest has no project. */
export async function resolveGlobalSystemTemplate(systemKey: string) {
  return db.communicationTemplate.findFirst({
    where: {
      systemKey,
      isSystem: true,
      type: 'EMAIL',
      projectId: null,
    },
    select: {
      id: true,
      designJson: true,
      dataset: true,
      projectId: true,
      subjectOrFilename: true,
    },
  });
}

/**
 * Render a system email template to final HTML with all merge tags replaced.
 * Returns null if the template has no usable design or produces empty output.
 */
export function renderSystemEmailTemplate(
  designJson: unknown,
  data: Record<string, unknown>,
  options?: {
    logoUrl?: string | null;
  },
): string | null {
  if (designJson == null) return null;

  const rawHtml = generateEmailHtml(designJson, options);
  if (!rawHtml || rawHtml.trim().length === 0) return null;

  // biome-ignore lint/suspicious/noExplicitAny: processHtmlTemplate uses Record<string, any>
  return processHtmlTemplate(rawHtml, data as Record<string, any>);
}
