import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  projectTemplateExportNames,
  resolveTemplateDestination,
  serializeProjectTemplateFile,
} from '@/lib/templates/template-exchange';

import { connectPrisma } from '../../support/database';
import { parseTemplateCommandArgs, type TemplateCommandArgs } from '../../support/template-args';

export const description = 'Write every template of one project to JSON.';

export const help = `Write every template of one project to JSON.

Usage:
  pnpm app project templates export --slug <slug> --destination <dir> [--env <path>]

Options:
  --slug <slug>         Project slug (required)
  --destination <dir>   Folder to write into (required)
  --env <path>          Env file used instead of .envs/project-templates-export.env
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

  const prisma = await connectPrisma();
  try {
    const project = await prisma.project.findUnique({
      where: { slug: options.slug },
      select: { id: true },
    });
    if (!project) throw new Error(`Project not found: ${options.slug}`);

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
    console.info(`Exported ${templates.length} template(s) from ${options.slug}.`);
  } finally {
    await prisma.$disconnect();
  }
}
