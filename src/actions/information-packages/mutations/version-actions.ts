'use server';

import { z } from 'zod';
import {
  addVersionFileUnsafe,
  createVersionUnsafe,
  deleteVersionFileUnsafe,
  deleteVersionUnsafe,
  publishVersionUnsafe,
  updateVersionUnsafe,
} from '@/lib/information-packages/versions';
import { createDateSchema } from '@/lib/schemas/common';
import {
  informationPackageFileKindSchema,
  informationPackageVersionFormSchema,
} from '@/lib/schemas/information-package';
import { overrideReasonSchema } from '@/lib/schemas/offering';
import { projectAction } from '@/lib/utils/safe-action';

function requireUserId(user: { id?: string }): string {
  if (!user.id) throw new Error('error.unauthorized');
  return user.id;
}

export const createInformationPackageVersionAction = projectAction
  .inputSchema(
    z.object({ projectId: z.string(), offeringId: z.string(), copyFromVersionId: z.string().nullable().optional() }),
  )
  .action(async ({ ctx, parsedInput }) => ({
    version: await createVersionUnsafe({
      projectId: ctx.projectId,
      offeringId: parsedInput.offeringId,
      copyFromVersionId: parsedInput.copyFromVersionId,
      userId: requireUserId(ctx.session.user),
    }),
  }));

export const updateInformationPackageVersionAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), versionId: z.string(), data: informationPackageVersionFormSchema }))
  .action(async ({ ctx, parsedInput }) => ({
    version: await updateVersionUnsafe(ctx.projectId, parsedInput.versionId, parsedInput.data),
  }));

export const publishInformationPackageVersionAction = projectAction
  .inputSchema(
    z.object({
      projectId: z.string(),
      versionId: z.string(),
      validFrom: createDateSchema(true),
      overrideReason: overrideReasonSchema,
    }),
  )
  .action(async ({ ctx, parsedInput }) => {
    if (!parsedInput.validFrom) throw new Error('error.informationPackage.validFromRequired');
    return publishVersionUnsafe({
      projectId: ctx.projectId,
      versionId: parsedInput.versionId,
      validFrom: parsedInput.validFrom,
      overrideReason: parsedInput.overrideReason,
    });
  });

export const deleteInformationPackageVersionAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), versionId: z.string() }))
  .action(async ({ ctx, parsedInput }) => {
    await deleteVersionUnsafe(ctx.projectId, parsedInput.versionId);
    return { success: true };
  });

export const addInformationPackageFileAction = projectAction
  .inputSchema(
    z.object({
      projectId: z.string(),
      versionId: z.string(),
      kind: informationPackageFileKindSchema,
      name: z.string().trim().min(1).max(255),
      base64Data: z.string(),
    }),
  )
  .action(async ({ ctx, parsedInput }) => ({
    file: await addVersionFileUnsafe({
      ...parsedInput,
      projectId: ctx.projectId,
      userId: requireUserId(ctx.session.user),
    }),
  }));

export const deleteInformationPackageFileAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), fileId: z.string() }))
  .action(async ({ ctx, parsedInput }) => {
    await deleteVersionFileUnsafe(ctx.projectId, parsedInput.fileId);
    return { success: true };
  });
