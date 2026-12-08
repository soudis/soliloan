'use server';

import { OfferingRegime } from '@prisma/client';
import { z } from 'zod';
import { getOfferingHeadroomUnsafe } from '@/lib/offerings/check-offering-limits';
import { requireAltfgComplianceUnsafe } from '@/lib/offerings/offering-access';
import { createDateSchema } from '@/lib/schemas/common';
import { projectAction } from '@/lib/utils/safe-action';

export const getOfferingHeadroomAction = projectAction
  .inputSchema(
    z.object({
      projectId: z.string(),
      offeringId: z.string().nullable().optional(),
      offerStart: createDateSchema(true),
      offerEnd: createDateSchema(false),
      regime: z.enum(OfferingRegime),
      isPreferred: z.boolean(),
    }),
  )
  .action(async ({ ctx, parsedInput }) => {
    if (!parsedInput.offerStart) throw new Error('error.invalidParameters');
    await requireAltfgComplianceUnsafe(ctx.projectId);
    return getOfferingHeadroomUnsafe(ctx.projectId, {
      id: parsedInput.offeringId ?? 'new',
      offerStart: parsedInput.offerStart,
      offerEnd: parsedInput.offerEnd ?? null,
      maximumAmount: 0,
      isPreferred: parsedInput.isPreferred,
      regime: parsedInput.regime,
    });
  });
