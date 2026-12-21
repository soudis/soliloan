import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { DashboardLayoutScope } from '@prisma/client';

import { connectPrisma } from '../support/database';

/** Writes `prisma/global-dashboard-layout.json` for `prisma/seed.ts`. */
const OUTPUT_FILE = path.join(process.cwd(), 'prisma', 'global-dashboard-layout.json');

export const description = 'Write the global default dashboard layout to JSON.';

export const help = `Write the global default dashboard layout to JSON.

Usage:
  pnpm app dashboard export-global-layout [--env <path>]

Options:
  --env <path>   Env file used instead of .envs/dashboard-export-global-layout.env
  --help         Show this help
`;

export function parse(argv: string[]): Record<string, never> {
  if (argv.length > 0) throw new Error('export-global-layout takes no arguments');
  return {};
}

export async function run(_options: Record<string, never>): Promise<void> {
  const prisma = await connectPrisma();

  try {
    const row = await prisma.dashboardLayout.findFirst({
      where: { scope: DashboardLayoutScope.GLOBAL_DEFAULT },
      select: { layout: true },
    });

    if (!row) {
      throw new Error('No GLOBAL_DEFAULT dashboard layout found in the database.');
    }

    await mkdir(path.dirname(OUTPUT_FILE), { recursive: true });

    const payload = {
      layout: row.layout ?? { rows: [] },
    };
    const fileContents = `${JSON.stringify(payload, null, 2)}\n`;
    await writeFile(OUTPUT_FILE, fileContents, 'utf8');
    console.info(`Exported global dashboard layout -> ${path.relative(process.cwd(), OUTPUT_FILE)}`);
  } finally {
    await prisma.$disconnect();
  }
}
