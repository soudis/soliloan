import path from 'node:path';

import {
  planProjectTemplateImport,
  projectTemplateWriteData,
  resolveTemplateDestination,
} from '@/lib/templates/template-exchange';

import { connectPrisma, requireAdminUser } from '../../support/database';
import { parseTemplateCommandArgs, type TemplateCommandArgs } from '../../support/template-args';
import { readProjectTemplateFiles } from '../../support/template-files';

export const description = 'Load project template JSON onto one project.';

export const help = `Load project template JSON onto one project.

Usage:
  pnpm app project templates import --slug <slug> --destination <dir> [--env <path>]

A system copy is matched by systemKey. Any other template is matched by name.
A match is updated. No match creates a template in this project. Templates
with no file stay. Global system templates and other projects stay unchanged.
An ambiguous name or an invalid file fails and nothing is written.

Options:
  --slug <slug>         Project slug (required)
  --destination <dir>   Folder to read (required)
  --env <path>          Env file used instead of .envs/project-templates-import.env
  --help                Show this help
`;

export function parse(argv: string[]): TemplateCommandArgs & { slug: string } {
  const args = parseTemplateCommandArgs(argv);
  if (!args.slug) throw new Error('--slug is required');
  return { ...args, slug: args.slug };
}

export async function run(options: TemplateCommandArgs & { slug: string }): Promise<void> {
  const destination = resolveTemplateDestination('project', options.destination);
  if (!destination.ok) throw new Error(destination.message);
  const directory = path.resolve(destination.value);
  const files = await readProjectTemplateFiles(directory);

  const prisma = await connectPrisma();
  try {
    const project = await prisma.project.findUnique({
      where: { slug: options.slug },
      select: { id: true },
    });
    if (!project) throw new Error(`Project not found: ${options.slug}`);

    const rows = await prisma.communicationTemplate.findMany({
      where: { projectId: project.id },
      select: { id: true, name: true, systemKey: true },
    });
    const plan = planProjectTemplateImport(rows, files);
    if (!plan.ok) throw new Error(plan.message);

    const creates = plan.value.filter((write) => write.action === 'create');
    const createdById = creates.length > 0 ? (await requireAdminUser(prisma)).id : null;

    await prisma.$transaction(async (tx) => {
      for (const write of plan.value) {
        const data = projectTemplateWriteData(write.file);
        if (write.action === 'update') {
          await tx.communicationTemplate.update({
            where: { id: write.id },
            data,
          });
          continue;
        }
        if (!createdById) throw new Error('SOLILOAN_ADMIN_EMAIL is not set');
        await tx.communicationTemplate.create({
          data: {
            ...data,
            project: { connect: { id: project.id } },
            createdBy: { connect: { id: createdById } },
          },
        });
      }
    });

    const updates = plan.value.length - creates.length;
    console.info(`Imported ${updates} template(s) and created ${creates.length} in ${options.slug}.`);
  } finally {
    await prisma.$disconnect();
  }
}
