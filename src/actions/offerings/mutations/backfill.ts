'use server';

import { z } from 'zod';
import { type BackfillInput, previewBackfillUnsafe, runBackfillUnsafe } from '@/lib/offerings/backfill';
import { type BackfillFormData, backfillFormSchema } from '@/lib/schemas/backfill';
import { projectAction } from '@/lib/utils/safe-action';

function toInput(projectId: string, data: BackfillFormData): BackfillInput {
  if (!data.signDateFrom || !data.signDateTo) throw new Error('error.invalidParameters');
  return {
    projectId,
    description: data.description,
    signDateFrom: data.signDateFrom,
    signDateTo: data.signDateTo,
    offeringId: data.offeringId ?? null,
    proof:
      data.withProof && data.proofChannel && data.proofEvidence
        ? { channel: data.proofChannel, evidence: data.proofEvidence }
        : null,
    declaration: data.withDeclaration && data.declarationGround ? { ground: data.declarationGround } : null,
  };
}

export const previewBackfillAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), data: backfillFormSchema }))
  .action(async ({ ctx, parsedInput }) => previewBackfillUnsafe(toInput(ctx.projectId, parsedInput.data)));

export const runBackfillAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), data: backfillFormSchema }))
  .action(async ({ ctx, parsedInput }) => {
    const userId = ctx.session.user.id;
    if (!userId) throw new Error('error.unauthorized');
    return runBackfillUnsafe({ ...toInput(ctx.projectId, parsedInput.data), userId });
  });
