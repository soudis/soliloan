'use server';

import { getOfferingOptionsUnsafe } from '@/lib/offerings/get-offerings';
import { projectAction } from '@/lib/utils/safe-action';

export const getOfferingOptionsAction = projectAction.action(async ({ ctx }) => ({
  offerings: await getOfferingOptionsUnsafe(ctx.projectId),
}));
