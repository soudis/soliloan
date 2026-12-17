'use server';

import type { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/lib/db';
import { parseTemplateFile, TEMPLATE_FILE_MAX_BYTES, templateFileCreateData } from '@/lib/templates/template-file';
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

export const importProjectTemplateAction = projectAction
  .inputSchema(importProjectTemplateSchema)
  .action(async ({ parsedInput, ctx }) => {
    const file = readTemplateFile(parsedInput.file);
    const data = templateFileCreateData(file, { projectId: ctx.projectId });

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
        project: { connect: { id: ctx.projectId } },
        createdBy: { connect: { id: ctx.session.user.id } },
      },
    });

    revalidatePath('/configuration');
    return { id: template.id };
  });

export const importGlobalTemplateAction = adminAction
  .inputSchema(importGlobalTemplateSchema)
  .action(async ({ parsedInput, ctx }) => {
    const file = readTemplateFile(parsedInput.file);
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
