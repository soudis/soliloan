'use server';

import { z } from 'zod';
import { getLoanAltfgContextUnsafe } from '@/lib/offerings/get-loan-altfg-context';
import { createDateSchema } from '@/lib/schemas/common';
import { projectAction } from '@/lib/utils/safe-action';

export const getLoanAltfgContextAction = projectAction
  .inputSchema(
    z.object({
      projectId: z.string(),
      lenderId: z.string(),
      loanId: z.string().nullable().optional(),
      signDate: createDateSchema(true),
      amount: z.number().min(0),
      offeringId: z.string().nullable().optional(),
    }),
  )
  .action(async ({ ctx, parsedInput }) => {
    if (!parsedInput.signDate) throw new Error('error.invalidParameters');
    return getLoanAltfgContextUnsafe({ ...parsedInput, signDate: parsedInput.signDate, projectId: ctx.projectId });
  });
