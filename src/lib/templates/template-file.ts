import { TemplateDataset, TemplateType } from '@prisma/client';
import { z } from 'zod';

export const TEMPLATE_FILE_FORMAT = 'soliloan-template';
export const TEMPLATE_FILE_VERSION = 1;
/** Stay under the server-action body limit. */
export const TEMPLATE_FILE_MAX_BYTES = 1_000_000;

const FILENAME_BAD_CHARS = /[/\\?%*:|"<>]/g;
/** Same shape as a system template file name: `yearly-account-notification`. */
const SYSTEM_TEMPLATE_KEY_PATTERN = /^[A-Za-z0-9_-]+$/;

const templateFileSchema = z.strictObject({
  format: z.literal(TEMPLATE_FILE_FORMAT),
  version: z.literal(TEMPLATE_FILE_VERSION),
  name: z
    .string()
    .min(1)
    .max(100)
    .refine((name) => name.trim().length > 0),
  description: z.string().max(500).nullable().optional(),
  type: z.enum(TemplateType),
  dataset: z.enum(TemplateDataset),
  subjectOrFilename: z.string().max(500).nullable().optional(),
  designJson: z.record(z.string(), z.unknown()),
  htmlContent: z.string().nullable().optional(),
  isPublic: z.boolean().nullable().optional(),
  /**
   * Set by a project export so the file can be written back onto that Systemvorlage.
   * Absent or null means an ordinary Vorlage.
   */
  systemKey: z.string().regex(SYSTEM_TEMPLATE_KEY_PATTERN).nullable().optional(),
});

export type TemplateFile = {
  format: typeof TEMPLATE_FILE_FORMAT;
  version: typeof TEMPLATE_FILE_VERSION;
  name: string;
  description: string | null;
  type: TemplateType;
  dataset: TemplateDataset;
  subjectOrFilename: string | null;
  designJson: Record<string, unknown>;
  htmlContent: string | null;
  isPublic: boolean;
  /** Project export of a Systemvorlage. Null for an ordinary Vorlage. */
  systemKey: string | null;
};

export type TemplateFileSource = {
  name: string;
  description: string | null;
  type: TemplateType;
  dataset: TemplateDataset;
  subjectOrFilename: string | null;
  designJson: unknown;
  htmlContent: string | null;
  isPublic: boolean;
};

export type TemplateFileScope = { projectId: string } | { global: true };

export type ParseTemplateFileResult = { ok: true; file: TemplateFile } | { ok: false };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTemplateFile(file: z.infer<typeof templateFileSchema>): TemplateFile {
  return {
    format: TEMPLATE_FILE_FORMAT,
    version: TEMPLATE_FILE_VERSION,
    name: file.name,
    description: file.description ?? null,
    type: file.type,
    dataset: file.dataset,
    subjectOrFilename: file.subjectOrFilename ?? null,
    designJson: file.designJson,
    htmlContent: file.htmlContent ?? null,
    isPublic: file.type === 'DOCUMENT' ? Boolean(file.isPublic) : false,
    systemKey: file.systemKey ?? null,
  };
}

/** JSON file for one Vorlage. A re-upload of this text creates a Vorlage with the same content. */
export function serializeTemplateFile(template: TemplateFileSource): string {
  if (!isPlainObject(template.designJson)) {
    throw new Error('error.template.fileInvalid');
  }

  const { systemKey: _systemKey, ...downloadable } = normalizeTemplateFile({
    format: TEMPLATE_FILE_FORMAT,
    version: TEMPLATE_FILE_VERSION,
    name: template.name,
    description: template.description,
    type: template.type,
    dataset: template.dataset,
    subjectOrFilename: template.subjectOrFilename,
    designJson: template.designJson,
    htmlContent: template.htmlContent,
    isPublic: template.type === 'DOCUMENT' ? template.isPublic : false,
  });

  return `${JSON.stringify(downloadable, null, 2)}\n`;
}

/**
 * Accepts a version-1 soliloan template file.
 * A project export may also carry `systemKey` (or `null`). Checked-in system design files and any other keys are rejected.
 */
export function parseTemplateFile(input: unknown): ParseTemplateFileResult {
  const parsed = templateFileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false };
  }
  return { ok: true, file: normalizeTemplateFile(parsed.data) };
}

export function templateFileContent(file: TemplateFile) {
  return {
    name: file.name,
    description: file.description,
    subjectOrFilename: file.subjectOrFilename,
    type: file.type,
    dataset: file.dataset,
    designJson: file.designJson,
    htmlContent: file.htmlContent,
    isPublic: file.isPublic,
  };
}

export type ProjectTemplateFilePlan =
  | { ok: true; action: 'create-custom' }
  | { ok: true; action: 'create-system' }
  | { ok: true; action: 'update-system'; id: string }
  | { ok: false };

/**
 * A file with a systemKey is written onto that project's Systemvorlage.
 * The key must belong to a global Systemvorlage of the same type and dataset.
 * A file without one creates an ordinary Vorlage.
 */
export function planProjectTemplateFileImport(
  file: TemplateFile,
  globalTemplate: { type: TemplateType; dataset: TemplateDataset } | null,
  projectTemplate: { id: string } | null,
): ProjectTemplateFilePlan {
  if (file.systemKey === null) {
    return { ok: true, action: 'create-custom' };
  }
  if (globalTemplate == null || globalTemplate.type !== file.type || globalTemplate.dataset !== file.dataset) {
    return { ok: false };
  }
  if (projectTemplate) {
    return { ok: true, action: 'update-system', id: projectTemplate.id };
  }
  return { ok: true, action: 'create-system' };
}

/** The admin list creates an ordinary global Vorlage. It does not replace a Systemvorlage. */
export function canCreateGlobalTemplateFromFile(file: TemplateFile): boolean {
  return file.systemKey === null;
}

/**
 * Fields for a new Vorlage. Scope comes from the table that received the file.
 * A project file that names a Systemvorlage keeps that key. A global upload never does.
 */
export function templateFileCreateData(file: TemplateFile, scope: TemplateFileScope) {
  const systemKey = 'projectId' in scope ? file.systemKey : null;
  const shared = {
    ...templateFileContent(file),
    isSystem: systemKey !== null,
    systemKey,
  };

  if ('projectId' in scope) {
    return { ...shared, isGlobal: false, projectId: scope.projectId };
  }

  return { ...shared, isGlobal: true, projectId: null };
}

export function templateFileDownloadName(name: string): string {
  const safe =
    name
      .replace(FILENAME_BAD_CHARS, '_')
      .replace(/[\r\n]/g, '')
      .trim() || 'vorlage';
  return `${safe}.json`;
}
