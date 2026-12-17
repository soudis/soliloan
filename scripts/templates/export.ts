/**
 * Write every global system template to JSON.
 *
 *   pnpm templates:export
 *   pnpm templates:export --destination <dir>
 *   pnpm templates:export --env <path>
 *
 * Default destination is prisma/system-template-designs. Each file is
 * `<systemKey>.json` with `{ designJson, subjectOrFilename }`.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { resolveTemplateDestination, serializeSystemTemplateDesign } from '@/lib/templates/template-exchange';

import { loadScriptEnv } from '../script-env';
import { parseTemplateCommandArgs } from './args';
import { connectPrisma } from './database';

const SCRIPT_NAME = 'templates-export';

function printHelp() {
  console.info(`Write every global system template to JSON.

Usage:
  pnpm templates:export [--destination <dir>] [--env <path>]

Options:
  --destination <dir>   Folder for <systemKey>.json files
                        (default: prisma/system-template-designs)
  --env <path>          Env file applied after .env, scripts/.env, and
                        scripts/.templates-export.env
  --help                Show this help
`);
}

async function main() {
  const args = parseTemplateCommandArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (args.slug) throw new Error('--slug is only valid for project template commands');

  const destination = resolveTemplateDestination('system', args.destination);
  if (!destination.ok) throw new Error(destination.message);
  const directory = path.resolve(destination.value);

  loadScriptEnv(SCRIPT_NAME);
  const prisma = await connectPrisma();
  try {
    const templates = await prisma.communicationTemplate.findMany({
      where: {
        isSystem: true,
        isGlobal: true,
        projectId: null,
        systemKey: { not: null },
      },
      select: {
        systemKey: true,
        designJson: true,
        subjectOrFilename: true,
      },
      orderBy: { systemKey: 'asc' },
    });

    await mkdir(directory, { recursive: true });
    for (const template of templates) {
      if (!template.systemKey) continue;
      if (!/^[A-Za-z0-9_-]+$/.test(template.systemKey)) {
        throw new Error(`Invalid systemKey: ${template.systemKey}`);
      }
      const filePath = path.join(directory, `${template.systemKey}.json`);
      let contents: string;
      try {
        contents = serializeSystemTemplateDesign({
          designJson: template.designJson ?? {},
          subjectOrFilename: template.subjectOrFilename,
        });
      } catch {
        throw new Error(`System template ${template.systemKey} has no design object`);
      }
      await writeFile(filePath, contents, 'utf8');
      console.info(`Exported ${template.systemKey} -> ${path.relative(process.cwd(), filePath)}`);
    }
    console.info(`Exported ${templates.length} global system template(s).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
