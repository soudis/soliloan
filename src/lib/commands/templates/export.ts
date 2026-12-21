import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { resolveTemplateDestination, serializeSystemTemplateDesign } from '@/lib/templates/template-exchange';

import { connectPrisma } from '../support/database';
import { parseTemplateCommandArgs, type TemplateCommandArgs } from '../support/template-args';

export const description = 'Write every global system template to JSON.';

export const help = `Write every global system template to JSON.

Usage:
  pnpm app templates export [--destination <dir>] [--env <path>]

Options:
  --destination <dir>   Folder for <systemKey>.json files
                        (default: prisma/system-template-designs)
  --env <path>          Env file used instead of .envs/templates-export.env
  --help                Show this help
`;

export function parse(argv: string[]): TemplateCommandArgs {
  const args = parseTemplateCommandArgs(argv);
  if (args.slug) throw new Error('--slug is only valid for project template commands');
  return args;
}

export async function run(options: TemplateCommandArgs): Promise<void> {
  const destination = resolveTemplateDestination('system', options.destination);
  if (!destination.ok) throw new Error(destination.message);
  const directory = path.resolve(destination.value);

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
