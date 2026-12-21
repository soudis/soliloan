import path from 'node:path';

import { SYSTEM_TEMPLATE_CATALOG, systemTemplateCatalogEntry } from '@/lib/templates/system-template-catalog';
import {
  planSystemTemplateImport,
  resolveTemplateDestination,
  systemTemplateCreateData,
  systemTemplateUpdateData,
} from '@/lib/templates/template-exchange';

import { connectPrisma, requireAdminUser } from '../support/database';
import { parseTemplateCommandArgs, type TemplateCommandArgs } from '../support/template-args';
import { readSystemTemplateDesigns } from '../support/template-files';

export const description = 'Load global system template JSON onto the global system templates.';

export const help = `Load global system template JSON onto the global system templates.

Usage:
  pnpm app templates import [--destination <dir>] [--env <path>]

An existing systemKey is updated (design and subject or filename). A systemKey
the seed knows is created when the row is missing. Any other systemKey fails
and nothing is written. Other projects stay unchanged.

Options:
  --destination <dir>   Folder of <systemKey>.json files
                        (default: prisma/system-template-designs)
  --env <path>          Env file used instead of .envs/templates-import.env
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
  const files = await readSystemTemplateDesigns(directory);

  const prisma = await connectPrisma();
  try {
    const rows = await prisma.communicationTemplate.findMany({
      where: {
        projectId: null,
        systemKey: { not: null },
      },
      select: { id: true, systemKey: true },
    });
    const globalRows = rows.flatMap((row) => (row.systemKey ? [{ id: row.id, systemKey: row.systemKey }] : []));
    const plan = planSystemTemplateImport(globalRows, files, SYSTEM_TEMPLATE_CATALOG);
    if (!plan.ok) throw new Error(plan.message);

    const createdById = plan.value.creates.length > 0 ? (await requireAdminUser(prisma)).id : null;

    await prisma.$transaction(async (tx) => {
      for (const update of plan.value.updates) {
        await tx.communicationTemplate.update({
          where: { id: update.id },
          data: systemTemplateUpdateData(update),
        });
      }
      for (const create of plan.value.creates) {
        const entry = systemTemplateCatalogEntry(create.systemKey);
        if (!entry || !createdById) throw new Error(`Unknown system template key: ${create.systemKey}`);
        await tx.communicationTemplate.create({
          data: {
            ...systemTemplateCreateData(entry, create),
            createdBy: { connect: { id: createdById } },
          },
        });
      }
    });

    console.info(
      `Imported ${plan.value.updates.length} global system template(s), created ${plan.value.creates.length}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}
