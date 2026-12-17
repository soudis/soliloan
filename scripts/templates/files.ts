import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  type ProjectTemplateFile,
  parseProjectTemplateFile,
  parseSystemTemplateDesign,
  type SystemTemplateDesignFile,
} from '@/lib/templates/template-exchange';

const SYSTEM_TEMPLATE_KEY_PATTERN = /^[A-Za-z0-9_-]+$/;

export async function readJsonFiles(dir: string): Promise<Array<{ name: string; value: unknown }>> {
  const entries = await readdir(dir, { withFileTypes: true }).catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error(`Destination not found: ${dir}`);
    }
    throw error;
  });

  const files: Array<{ name: string; value: unknown }> = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const text = await readFile(path.join(dir, entry.name), 'utf8');
    try {
      files.push({ name: entry.name, value: JSON.parse(text) as unknown });
    } catch {
      throw new Error(`Invalid template JSON: ${entry.name}`);
    }
  }
  return files;
}

export async function readSystemTemplateDesigns(dir: string): Promise<SystemTemplateDesignFile[]> {
  const files = await readJsonFiles(dir);
  return files.map((file) => {
    const systemKey = file.name.slice(0, -'.json'.length);
    if (!SYSTEM_TEMPLATE_KEY_PATTERN.test(systemKey)) {
      throw new Error(`Invalid system template file name: ${file.name}`);
    }
    const design = parseSystemTemplateDesign(file.value);
    if (!design.ok) throw new Error(`Invalid template JSON: ${file.name}`);
    return { systemKey, ...design.value };
  });
}

export async function readProjectTemplateFiles(dir: string): Promise<ProjectTemplateFile[]> {
  const files = await readJsonFiles(dir);
  return files.map((file) => {
    const parsed = parseProjectTemplateFile(file.value);
    if (!parsed.ok) throw new Error(`Invalid template JSON: ${file.name}`);
    return parsed.value;
  });
}
