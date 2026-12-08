'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { attachProofScanUnsafe } from '@/lib/offerings/proof-scan';
import { loanAction } from '@/lib/utils/safe-action';

/** Attaches the scan of an Empfangsbestätigung to a Zustellnachweis of the Kredit. */
export const attachProofScanAction = loanAction
  .inputSchema(
    z.object({
      loanId: z.string(),
      proofId: z.string(),
      name: z.string().trim().min(1).max(255),
      base64Data: z.string(),
    }),
  )
  .action(async ({ ctx, parsedInput }) => {
    const userId = ctx.session.user.id;
    if (!userId) throw new Error('error.unauthorized');
    const result = await attachProofScanUnsafe({ ...parsedInput, userId });
    revalidatePath(`/lenders/${result.lenderId}`);
    return { fileId: result.fileId, name: result.name };
  });
