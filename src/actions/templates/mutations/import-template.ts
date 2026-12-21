'use server';

import type { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/lib/db';
import {
  canCreateGlobalTemplateFromFile,
  parseTemplateFile,
  planProjectTemplateFileImport,
  TEMPLATE_FILE_MAX_BYTES,
  type TemplateFile,
  templateFileContent,
  templateFileCreateData,
} from '@/lib/templates/template-file';
import { adminAction, projectAction } from '@/lib/utils/safe-action';

const importProjectTemplateSchema = z.object({
  projectId: z.string().min(1),
  file: z.unknown(),
});

const importGlobalTemplateSchema = z.object({
  file: z.unknown(),
});

function readTemplateFile(file: unknown) {
  const encoded = JSON.stringify(file);
  if (typeof encoded !== 'string' || encoded.length > TEMPLATE_FILE_MAX_BYTES) {
    throw new Error('error.template.fileInvalid');
  }

  const parsed = parseTemplateFile(file);
  if (!parsed.ok) {
    throw new Error('error.template.fileInvalid');
  }
  return parsed.file;
}

async function writeProjectTemplate(file: TemplateFile, projectId: string, userId: string) {
  const globalTemplate = file.systemKey
    ? await db.communicationTemplate.findFirst({
        where: { systemKey: file.systemKey, projectId: null, isGlobal: true, isSystem: true },
        select: { type: true, dataset: true },
      })
    : null;
  const projectTemplate = file.systemKey
    ? await db.communicationTemplate.findFirst({
        where: { systemKey: file.systemKey, projectId },
        select: { id: true },
      })
    : null;
  const plan = planProjectTemplateFileImport(file, globalTemplate, projectTemplate);
  if (!plan.ok) {
    throw new Error('error.template.fileInvalid');
  }

  const content = templateFileContent(file);
  const designJson = content.designJson as Prisma.InputJsonValue;

  if (plan.action === 'update-system') {
    await db.communicationTemplate.update({
      where: { id: plan.id },
      data: { ...content, designJson },
    });
    return plan.id;
  }

  const data = templateFileCreateData(file, { projectId });
  const template = await db.communicationTemplate.create({
    data: {
      name: data.name,
      description: data.description,
      subjectOrFilename: data.subjectOrFilename,
      type: data.type,
      dataset: data.dataset,
      designJson,
      htmlContent: data.htmlContent,
      isPublic: data.isPublic,
      isGlobal: data.isGlobal,
      isSystem: data.isSystem,
      systemKey: data.systemKey,
      project: { connect: { id: projectId } },
      createdBy: { connect: { id: userId } },
    },
  });
  return template.id;
}

export const importProjectTemplateAction = projectAction
  .inputSchema(importProjectTemplateSchema)
  .action(async ({ parsedInput, ctx }) => {
    const file = readTemplateFile(parsedInput.file);
    const userId = ctx.session.user.id;
    if (!userId) {
      throw new Error('error.unauthorized');
    }
    const id = await writeProjectTemplate(file, ctx.projectId, userId);

    revalidatePath('/configuration');
    return { id };
  });

export const importGlobalTemplateAction = adminAction
  .inputSchema(importGlobalTemplateSchema)
  .action(async ({ parsedInput, ctx }) => {
    const file = readTemplateFile(parsedInput.file);
    if (!canCreateGlobalTemplateFromFile(file)) {
      throw new Error('error.template.fileInvalid');
    }
    const data = templateFileCreateData(file, { global: true });

    const template = await db.communicationTemplate.create({
      data: {
        name: data.name,
        description: data.description,
        subjectOrFilename: data.subjectOrFilename,
        type: data.type,
        dataset: data.dataset,
        designJson: data.designJson as Prisma.InputJsonValue,
        htmlContent: data.htmlContent,
        isPublic: data.isPublic,
        isGlobal: data.isGlobal,
        isSystem: data.isSystem,
        createdBy: { connect: { id: ctx.session.user.id } },
      },
    });

    revalidatePath('/admin/templates');
    return { id: template.id };
  });
