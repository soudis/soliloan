import type { Prisma } from '@prisma/client';

import { SYSTEM_TEMPLATE_DESIGNS_DIR } from './load-system-template-design';
import type { SystemTemplateCatalogEntry } from './system-template-catalog';
import {
  parseTemplateFile,
  serializeTemplateFile,
  type TemplateFileSource,
  templateFileDownloadName,
} from './template-file';

const SYSTEM_TEMPLATE_KEY_PATTERN = /^[A-Za-z0-9_-]+$/;

export type ExchangeResult<T> = { ok: true; value: T } | { ok: false; message: string };

export type ProjectTemplateFile = {
  format: 'soliloan-template';
  version: 1;
  name: string;
  description: string | null;
  type: TemplateFileSource['type'];
  dataset: TemplateFileSource['dataset'];
  subjectOrFilename: string | null;
  designJson: Record<string, unknown>;
  htmlContent: string | null;
  isPublic: boolean;
  systemKey: string | null;
};

export type ProjectTemplateRow = {
  id: string;
  name: string;
  systemKey: string | null;
};

export type ProjectTemplateWrite =
  | { action: 'update'; id: string; file: ProjectTemplateFile }
  | { action: 'create'; file: ProjectTemplateFile };

export type SystemTemplateDesign = {
  designJson: Record<string, unknown>;
  subjectOrFilename: string | null;
};

export type SystemTemplateDesignFile = SystemTemplateDesign & {
  systemKey: string;
};

export type SystemTemplateRow = {
  id: string;
  systemKey: string;
};

export type SystemTemplatePlan = {
  updates: Array<{ id: string } & SystemTemplateDesign>;
  creates: SystemTemplateDesignFile[];
};

type ProjectTemplateExportSource = TemplateFileSource & { systemKey: string | null };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(message: string): ExchangeResult<never> {
  return { ok: false, message };
}

export function serializeProjectTemplateFile(template: ProjectTemplateExportSource): string {
  const { systemKey, ...rest } = template;
  const file = JSON.parse(serializeTemplateFile(rest)) as Record<string, unknown>;
  file.systemKey = systemKey;
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** A project export file: the Vorlage file from upload/download, plus systemKey. */
export function parseProjectTemplateFile(input: unknown): ExchangeResult<ProjectTemplateFile> {
  if (!isPlainObject(input)) return fail('Invalid template JSON');

  const { systemKey, ...rest } = input;
  const parsed = parseTemplateFile(rest);
  if (!parsed.ok) return fail('Invalid template JSON');
  if (systemKey !== undefined && systemKey !== null) {
    if (typeof systemKey !== 'string' || !SYSTEM_TEMPLATE_KEY_PATTERN.test(systemKey)) {
      return fail('Invalid template JSON');
    }
  }

  return {
    ok: true,
    value: {
      ...parsed.file,
      systemKey: typeof systemKey === 'string' ? systemKey : null,
    },
  };
}

export function projectTemplateWriteData(file: ProjectTemplateFile) {
  return {
    name: file.name,
    description: file.description,
    subjectOrFilename: file.subjectOrFilename,
    type: file.type,
    dataset: file.dataset,
    designJson: file.designJson as Prisma.InputJsonValue,
    htmlContent: file.htmlContent,
    isPublic: file.isPublic,
    isGlobal: false as const,
    isSystem: file.systemKey !== null,
    systemKey: file.systemKey,
  };
}

export function planProjectTemplateImport(
  rows: ProjectTemplateRow[],
  files: ProjectTemplateFile[],
): ExchangeResult<ProjectTemplateWrite[]> {
  const rowsByName = new Map<string, ProjectTemplateRow[]>();
  const rowBySystemKey = new Map<string, ProjectTemplateRow>();

  for (const row of rows) {
    const named = rowsByName.get(row.name) ?? [];
    named.push(row);
    rowsByName.set(row.name, named);

    if (!row.systemKey) continue;
    if (rowBySystemKey.has(row.systemKey)) {
      return fail(`More than one template in this project has systemKey ${row.systemKey}`);
    }
    rowBySystemKey.set(row.systemKey, row);
  }

  const writes: ProjectTemplateWrite[] = [];
  const usedIds = new Set<string>();
  const createNames = new Set<string>();

  for (const file of files) {
    const named = rowsByName.get(file.name) ?? [];
    if (named.length > 1) {
      return fail(`More than one template in this project is named "${file.name}"`);
    }
    const byName = named[0] ?? null;

    if (file.systemKey) {
      const byKey = rowBySystemKey.get(file.systemKey) ?? null;
      if ((byKey && byName && byKey.id !== byName.id) || (!byKey && byName)) {
        return fail(`systemKey ${file.systemKey} and name "${file.name}" point at different templates`);
      }
      if (byKey) {
        if (usedIds.has(byKey.id)) return fail(`Two files match the template named "${byKey.name}"`);
        usedIds.add(byKey.id);
        writes.push({ action: 'update', id: byKey.id, file });
        continue;
      }
      if (createNames.has(file.name)) return fail(`Two files would create a template named "${file.name}"`);
      createNames.add(file.name);
      writes.push({ action: 'create', file });
      continue;
    }

    if (!byName) {
      if (createNames.has(file.name)) return fail(`Two files would create a template named "${file.name}"`);
      createNames.add(file.name);
      writes.push({ action: 'create', file });
      continue;
    }
    if (usedIds.has(byName.id)) return fail(`Two files match the template named "${byName.name}"`);
    usedIds.add(byName.id);
    writes.push({ action: 'update', id: byName.id, file });
  }

  const writtenNames = new Map<string, number>();
  const writtenKeys = new Map<string, number>();
  for (const write of writes) {
    writtenNames.set(write.file.name, (writtenNames.get(write.file.name) ?? 0) + 1);
    if (write.file.systemKey) {
      writtenKeys.set(write.file.systemKey, (writtenKeys.get(write.file.systemKey) ?? 0) + 1);
    }
  }
  for (const [name, count] of writtenNames) {
    if (count > 1) return fail(`Two files would write a template named "${name}"`);
  }
  for (const [systemKey, count] of writtenKeys) {
    if (count > 1) return fail(`Two files would write systemKey ${systemKey}`);
  }

  return { ok: true, value: writes };
}

export function serializeSystemTemplateDesign(design: {
  designJson: unknown;
  subjectOrFilename: string | null;
}): string {
  if (!isPlainObject(design.designJson)) {
    throw new Error('Design must be a JSON object');
  }
  return `${JSON.stringify(
    {
      designJson: design.designJson,
      subjectOrFilename: design.subjectOrFilename ?? null,
    },
    null,
    2,
  )}\n`;
}

/** `{ designJson, subjectOrFilename }`, or a legacy file that is the design object itself. */
export function parseSystemTemplateDesign(input: unknown): ExchangeResult<SystemTemplateDesign> {
  if (!isPlainObject(input)) return fail('Invalid template JSON');

  if ('designJson' in input) {
    if (!isPlainObject(input.designJson)) return fail('Invalid template JSON');
    const subject = input.subjectOrFilename;
    if (subject !== undefined && subject !== null && typeof subject !== 'string') {
      return fail('Invalid template JSON');
    }
    return {
      ok: true,
      value: {
        designJson: input.designJson,
        subjectOrFilename: subject ?? null,
      },
    };
  }

  return { ok: true, value: { designJson: input, subjectOrFilename: null } };
}

export function planSystemTemplateImport(
  rows: SystemTemplateRow[],
  files: SystemTemplateDesignFile[],
  catalog: readonly { systemKey: string }[],
): ExchangeResult<SystemTemplatePlan> {
  const known = new Set(catalog.map((entry) => entry.systemKey));
  const seen = new Set<string>();
  for (const file of files) {
    if (seen.has(file.systemKey)) return fail(`Two files use systemKey ${file.systemKey}`);
    seen.add(file.systemKey);
    if (!known.has(file.systemKey)) return fail(`Unknown system template key: ${file.systemKey}`);
  }

  const rowByKey = new Map<string, SystemTemplateRow>();
  for (const row of rows) {
    if (rowByKey.has(row.systemKey)) {
      return fail(`More than one global template has systemKey ${row.systemKey}`);
    }
    rowByKey.set(row.systemKey, row);
  }

  const updates: SystemTemplatePlan['updates'] = [];
  const creates: SystemTemplateDesignFile[] = [];
  for (const file of files) {
    const row = rowByKey.get(file.systemKey);
    if (row) {
      updates.push({
        id: row.id,
        designJson: file.designJson,
        subjectOrFilename: file.subjectOrFilename,
      });
    } else {
      creates.push(file);
    }
  }

  return { ok: true, value: { updates, creates } };
}

export function systemTemplateUpdateData(design: SystemTemplateDesign) {
  return {
    designJson: design.designJson as Prisma.InputJsonValue,
    subjectOrFilename: design.subjectOrFilename,
  };
}

export function systemTemplateCreateData(entry: SystemTemplateCatalogEntry, design: SystemTemplateDesign) {
  return {
    systemKey: entry.systemKey,
    name: entry.name,
    description: entry.description,
    type: entry.type,
    dataset: entry.dataset,
    designJson: design.designJson as Prisma.InputJsonValue,
    subjectOrFilename: design.subjectOrFilename,
    htmlContent: null,
    isGlobal: true as const,
    isSystem: true as const,
    isPublic: entry.type === 'DOCUMENT' && Boolean(entry.isPublic),
  };
}

export function resolveTemplateDestination(
  scope: 'system' | 'project',
  destination: string | null,
): ExchangeResult<string> {
  if (scope === 'project' && !destination) return fail('--destination is required');
  return { ok: true, value: destination ?? SYSTEM_TEMPLATE_DESIGNS_DIR };
}

export function projectTemplateExportNames(
  templates: Array<{ id: string; name: string; systemKey: string | null }>,
): Array<{ id: string; fileName: string }> {
  const used = new Set<string>();
  return templates.map((template) => {
    const preferred =
      template.systemKey && SYSTEM_TEMPLATE_KEY_PATTERN.test(template.systemKey)
        ? `${template.systemKey}.json`
        : templateFileDownloadName(template.name);
    const fileName = uniqueFileName(preferred, used);
    used.add(fileName);
    return { id: template.id, fileName };
  });
}

function uniqueFileName(preferred: string, used: Set<string>): string {
  if (!used.has(preferred)) return preferred;
  const dot = preferred.lastIndexOf('.');
  const stem = preferred.slice(0, dot);
  const ext = preferred.slice(dot);
  let suffix = 2;
  while (used.has(`${stem}-${suffix}${ext}`)) suffix += 1;
  return `${stem}-${suffix}${ext}`;
}
