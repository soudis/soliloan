/**
 * Write every template of one project to JSON.
 *
 *   pnpm project:templates:export --slug <slug> --destination <dir>
 *   pnpm project:templates:export --slug <slug> --destination <dir> --env <path>
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  projectTemplateExportNames,
  resolveTemplateDestination,
  serializeProjectTemplateFile,
} from '@/lib/templates/template-exchange';

import { loadScriptEnv } from '../../script-env';
import { parseTemplateCommandArgs } from '../../templates/args';
import { connectPrisma } from '../../templates/database';

const SCRIPT_NAME = 'project-templates-export';

function printHelp() {
  console.info(`Write every template of one project to JSON.

Usage:
  pnpm project:templates:export --slug <slug> --destination <dir> [--env <path>]

Options:
  --slug <slug>         Project slug (required)
  --destination <dir>   Folder to write into (required)
  --env <path>          Env file applied after .env, scripts/.env, and
                        scripts/.project-templates-export.env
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

  loadScriptEnv(SCRIPT_NAME);
  const prisma = await connectPrisma();
  try {
    const project = await prisma.project.findUnique({
      where: { slug: args.slug },
      select: { id: true },
    });
    if (!project) throw new Error(`Project not found: ${args.slug}`);

    const templates = await prisma.communicationTemplate.findMany({
      where: { projectId: project.id },
      select: {
        id: true,
        name: true,
        description: true,
        type: true,
        dataset: true,
        subjectOrFilename: true,
        designJson: true,
        htmlContent: true,
        isPublic: true,
        systemKey: true,
      },
      orderBy: [{ systemKey: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });

    const fileNames = new Map(projectTemplateExportNames(templates).map((entry) => [entry.id, entry.fileName]));
    await mkdir(directory, { recursive: true });

    for (const template of templates) {
      const fileName = fileNames.get(template.id);
      if (!fileName) continue;
      const filePath = path.join(directory, fileName);
      let contents: string;
      try {
        contents = serializeProjectTemplateFile({
          name: template.name,
          description: template.description,
          type: template.type,
          dataset: template.dataset,
          subjectOrFilename: template.subjectOrFilename,
          designJson: template.designJson,
          htmlContent: template.htmlContent,
          isPublic: template.isPublic,
          systemKey: template.systemKey,
        });
      } catch {
        throw new Error(`Template "${template.name}" has no design object`);
      }
      await writeFile(filePath, contents, 'utf8');
      console.info(`Exported ${template.name} -> ${path.relative(process.cwd(), filePath)}`);
    }
    console.info(`Exported ${templates.length} template(s) from ${args.slug}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
