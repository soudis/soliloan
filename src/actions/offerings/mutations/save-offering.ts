'use server';

import { z } from 'zod';
import { saveOfferingUnsafe } from '@/lib/offerings/save-offering';
import { offeringFormSchema, overrideReasonSchema } from '@/lib/schemas/offering';
import { projectAction } from '@/lib/utils/safe-action';

export const saveOfferingAction = projectAction
  .inputSchema(
    z.object({
      projectId: z.string(),
      offeringId: z.string().nullable().optional(),
      data: offeringFormSchema,
      overrideReason: overrideReasonSchema,
    }),
  )
  .action(async ({ ctx, parsedInput }) =>
    saveOfferingUnsafe({
      projectId: ctx.projectId,
      offeringId: parsedInput.offeringId,
      data: parsedInput.data,
      overrideReason: parsedInput.overrideReason,
    }),
  );
