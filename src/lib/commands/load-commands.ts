import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { type CommandListing, commandSegmentsFromRelativePath } from './registry';

export type LoadedCommand = CommandListing & {
  help: string;
  parse: (argv: string[]) => unknown;
  run: (options: unknown) => Promise<number | undefined>;
};

type CommandModule = {
  description: string;
  help: string;
  parse: (argv: string[]) => unknown;
  run: (options: never) => Promise<void>;
};

function exportsCommandSurface(value: unknown) {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return ['description', 'help', 'parse', 'run'].some((key) => record[key] !== undefined);
}

function isCommandModule(value: unknown): value is CommandModule {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.description === 'string' &&
    typeof record.help === 'string' &&
    typeof record.parse === 'function' &&
    typeof record.run === 'function'
  );
}

export async function loadAppCommands(root: string): Promise<LoadedCommand[]> {
  const entries = await readdir(root, { recursive: true });
  const commands: LoadedCommand[] = [];

  for (const entry of entries) {
    const relative = entry.toString().split('\\').join('/');
    const segments = commandSegmentsFromRelativePath(relative);
    if (!segments) continue;

    const imported = (await import(pathToFileURL(path.join(root, relative)).href)) as unknown;
    if (!isCommandModule(imported)) {
      if (exportsCommandSurface(imported)) {
        throw new Error(`${relative} must export description, help, parse, and run`);
      }
      continue;
    }

    commands.push({
      segments,
      description: imported.description,
      help: imported.help,
      parse: imported.parse,
      run: imported.run as (options: unknown) => Promise<number | undefined>,
    });
  }

  return commands;
}
