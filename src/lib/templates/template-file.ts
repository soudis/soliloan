import { TemplateDataset, TemplateType } from '@prisma/client';
import { z } from 'zod';

export const TEMPLATE_FILE_FORMAT = 'soliloan-template';
export const TEMPLATE_FILE_VERSION = 1;
/** Stay under the server-action body limit. */
export const TEMPLATE_FILE_MAX_BYTES = 1_000_000;

const FILENAME_BAD_CHARS = /[/\\?%*:|"<>]/g;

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
  };
}

/** JSON file for one Vorlage. A re-upload of this text creates a Vorlage with the same content. */
export function serializeTemplateFile(template: TemplateFileSource): string {
  if (!isPlainObject(template.designJson)) {
    throw new Error('error.template.fileInvalid');
  }

  const file = normalizeTemplateFile({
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

  return `${JSON.stringify(file, null, 2)}\n`;
}

/** Accepts only a version-1 soliloan template file. System design files and unknown keys are rejected. */
export function parseTemplateFile(input: unknown): ParseTemplateFileResult {
  const parsed = templateFileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false };
  }
  return { ok: true, file: normalizeTemplateFile(parsed.data) };
}

/**
 * Fields for a new Vorlage. Scope comes from the table that received the file.
 * The row is never a Systemvorlage.
 */
export function templateFileCreateData(file: TemplateFile, scope: TemplateFileScope) {
  const shared = {
    name: file.name,
    description: file.description,
    subjectOrFilename: file.subjectOrFilename,
    type: file.type,
    dataset: file.dataset,
    designJson: file.designJson,
    htmlContent: file.htmlContent,
    isPublic: file.type === 'DOCUMENT' ? file.isPublic : false,
    isSystem: false as const,
    systemKey: null,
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
