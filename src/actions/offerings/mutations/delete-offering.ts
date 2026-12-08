'use server';

import { z } from 'zod';
import { deleteOfferingUnsafe } from '@/lib/offerings/delete-offering';
import { projectAction } from '@/lib/utils/safe-action';

/** Deletes an Emission and takes it off its Kredite; one whose Infopaket was handed out can only be ended. */
export const deleteOfferingAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), offeringId: z.string() }))
  .action(async ({ ctx, parsedInput }) => deleteOfferingUnsafe(ctx.projectId, parsedInput.offeringId));
