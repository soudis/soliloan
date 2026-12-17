/**
 * Load project template JSON onto one project.
 *
 *   pnpm project:templates:import --slug <slug> --destination <dir>
 *   pnpm project:templates:import --slug <slug> --destination <dir> --env <path>
 *
 * A system copy is matched by systemKey. Any other template is matched by name.
 * A match is updated. No match creates a template in this project. Templates
 * with no file stay. Global system templates and other projects stay unchanged.
 * An ambiguous name or an invalid file fails and nothing is written.
 */
import path from 'node:path';

import {
  planProjectTemplateImport,
  projectTemplateWriteData,
  resolveTemplateDestination,
} from '@/lib/templates/template-exchange';

import { loadScriptEnv } from '../../script-env';
import { parseTemplateCommandArgs } from '../../templates/args';
import { connectPrisma, requireAdminUser } from '../../templates/database';
import { readProjectTemplateFiles } from '../../templates/files';

const SCRIPT_NAME = 'project-templates-import';

function printHelp() {
  console.info(`Load project template JSON onto one project.

Usage:
  pnpm project:templates:import --slug <slug> --destination <dir> [--env <path>]

Options:
  --slug <slug>         Project slug (required)
  --destination <dir>   Folder to read (required)
  --env <path>          Env file applied after .env, scripts/.env, and
                        scripts/.project-templates-import.env
  --help                Show this help
`);
}

async function main() {
  const args = parseTemplateCommandArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (!args.slug) throw new Error('--slug is required');

  const destination = resolveTemplateDestination('project', args.destination);
  if (!destination.ok) throw new Error(destination.message);
  const directory = path.resolve(destination.value);
  const files = await readProjectTemplateFiles(directory);

  loadScriptEnv(SCRIPT_NAME);
  const prisma = await connectPrisma();
  try {
    const project = await prisma.project.findUnique({
      where: { slug: args.slug },
      select: { id: true },
    });
    if (!project) throw new Error(`Project not found: ${args.slug}`);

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
    console.info(`Imported ${updates} template(s) and created ${creates.length} in ${args.slug}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
