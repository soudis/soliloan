/**
 * Download a dkp-v1 migration data package for inspection.
 *
 *   pnpm app project download-migration ./tmp/dkp-export
 *   pnpm app project download-migration ./tmp/dkp-export --env .envs/other.env
 *
 * Env:
 *   MIGRATION_BASE_URL=https://old-dkp.example.com
 *   MIGRATION_ACCESS_TOKEN=...
 */
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

import { fetchAndExtractDataPackage } from '@/lib/migration/import';

export const description = 'Download a dkp-v1 migration data package for inspection.';

export const help = `Download a dkp-v1 migration data package and extract it for inspection.

Usage:
  pnpm app project download-migration <target-dir> [--env <path>]

Arguments:
  <target-dir>            Directory to write the extracted package into (required).
                          Created if missing. Must be empty when it already exists.

Options:
  --env <path>            Env file used instead of .envs/project-download-migration.env
  --help                  Show this help
`;

export type DownloadMigrationArgs = {
  targetDir: string;
};

export function parse(argv: string[]): DownloadMigrationArgs {
  let targetDir: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('-')) {
      throw new Error(`Unknown argument: ${arg}`);
    }
    if (targetDir === null) {
      targetDir = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  if (!targetDir) throw new Error('target directory is required');
  return { targetDir };
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

async function assertEmptyTarget(targetDir: string) {
  try {
    const targetStat = await stat(targetDir);
    if (!targetStat.isDirectory()) {
      throw new Error(`Target is not a directory: ${targetDir}`);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return;
    }
    throw error;
  }

  const entries = await readdir(targetDir);
  if (entries.length > 0) {
    throw new Error(`Target directory is not empty: ${targetDir}`);
  }
}

export async function run(options: DownloadMigrationArgs): Promise<void> {
  const baseUrl = requireEnv('MIGRATION_BASE_URL');
  const accessToken = requireEnv('MIGRATION_ACCESS_TOKEN');
  const resolvedTarget = resolve(process.cwd(), options.targetDir);

  await assertEmptyTarget(resolvedTarget);

  console.info(`Fetching data package from ${baseUrl} ...`);

  const { tempDir, data, projectInfo } = await fetchAndExtractDataPackage(baseUrl, accessToken);

  try {
    await mkdir(resolvedTarget, { recursive: true });
    await cp(tempDir, resolvedTarget, { recursive: true });

    const entries = (await readdir(resolvedTarget)).sort();

    console.info(`Project: ${projectInfo.projectname} (${projectInfo.projectid})`);
    console.info(`Admins: ${data.admin?.length ?? 0}`);
    console.info(`Users: ${data.user.length}`);
    console.info(`Contracts: ${data.contract.length}`);
    console.info(`Transactions: ${data.transaction.length}`);
    console.info(`Files: ${data.file?.length ?? 0}`);
    console.info(`Wrote ${entries.length} entries to ${resolvedTarget}`);
    for (const entry of entries) {
      console.info(`  ${entry}`);
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
