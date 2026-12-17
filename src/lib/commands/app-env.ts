import { resolve } from 'node:path';

import { config as loadEnvFile } from 'dotenv';

export type AppEnvFile = {
  path: string;
  optional: boolean;
};

/**
 * `.env`, then one more file. `--env` selects that file. Otherwise `.envs/<command>.env`
 * is loaded when it exists. Nothing under `scripts/` is read.
 */
export function appEnvPlan(commandKey: string, envFile: string | null): AppEnvFile[] {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(commandKey)) {
    throw new Error(`Invalid command name: ${commandKey}`);
  }
  if (envFile !== null && (envFile.length === 0 || envFile.startsWith('-'))) {
    throw new Error('--env requires a path');
  }

  return [
    { path: '.env', optional: true },
    { path: envFile ?? `.envs/${commandKey}.env`, optional: envFile === null },
  ];
}

export function loadAppEnv(commandKey: string, envFile: string | null, cwd = process.cwd()): string[] {
  const seen = new Set<string>();
  const loaded: string[] = [];

  for (const file of appEnvPlan(commandKey, envFile)) {
    const resolved = resolve(cwd, file.path);
    if (seen.has(resolved)) continue;

    const result = loadEnvFile({ path: resolved, override: true, quiet: true });
    if (!result.error) {
      seen.add(resolved);
      loaded.push(file.path);
      continue;
    }

    const code = (result.error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' && file.optional) continue;
    if (code === 'ENOENT') throw new Error(`Env file not found: ${file.path}`);
    throw result.error;
  }

  if (loaded.length > 0) {
    console.info(`Loaded env from ${loaded.join(', ')}`);
  }
  return loaded;
}
