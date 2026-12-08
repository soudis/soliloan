import type { Prisma } from '@prisma/client';

/**
 * Global system templates for AltFG Emissionen (Infopaket email, Empfangsbestätigung, Kreditvertrag,
 * Anlegererklärung). `loan-contract-altfg-with-blocks` is retired, but project copies of it remain.
 * Projects see, pick and render them only with `configuration.altfgCompliance`. Safe to import from
 * client components (no DB).
 */
export const ALTFG_SYSTEM_TEMPLATE_KEYS = [
  'information-package-email',
  'information-package-receipt',
  'loan-contract-altfg',
  'loan-contract-altfg-with-blocks',
  'investor-declaration-altfg',
] as const;

export type AltfgSystemTemplateKey = (typeof ALTFG_SYSTEM_TEMPLATE_KEYS)[number];

export function isAltfgSystemTemplateKey(systemKey: string | null | undefined): systemKey is AltfgSystemTemplateKey {
  return systemKey != null && (ALTFG_SYSTEM_TEMPLATE_KEYS as readonly string[]).includes(systemKey);
}

/** Prisma filter that drops the AltFG system templates (and project copies of them) unless the project has AltFG on. */
export function altfgSystemTemplateWhere(altfgCompliance: boolean): Prisma.CommunicationTemplateWhereInput {
  if (altfgCompliance) return {};
  return { OR: [{ systemKey: null }, { systemKey: { notIn: [...ALTFG_SYSTEM_TEMPLATE_KEYS] } }] };
}

/** In-memory variant of {@link altfgSystemTemplateWhere}. */
export function withoutHiddenAltfgTemplates<T extends { systemKey: string | null }>(
  templates: T[],
  altfgCompliance: boolean,
): T[] {
  if (altfgCompliance) return templates;
  return templates.filter((template) => !isAltfgSystemTemplateKey(template.systemKey));
}
