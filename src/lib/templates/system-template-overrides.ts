type TemplateOverrideRow = { id: string; systemKey: string | null; projectId: string | null };

/**
 * Drops a global system template when the project has its own copy of it (same systemKey). Templates without
 * a systemKey are no copies, so they always stay.
 */
export function withoutOverriddenSystemTemplates<T extends TemplateOverrideRow>(templates: T[]): T[] {
  const projectKeys = new Set(
    templates.filter((template) => template.projectId && template.systemKey).map((template) => template.systemKey),
  );
  return templates.filter(
    (template) => template.projectId || !template.systemKey || !projectKeys.has(template.systemKey),
  );
}
