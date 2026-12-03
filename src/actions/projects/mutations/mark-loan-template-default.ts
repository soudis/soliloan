'use server';

import { markLoanTemplateAsDefaultUnsafe } from '@/lib/loan-templates/mutations';
import { idObjectSchema } from '@/lib/schemas/common';
import { configurationAction } from '@/lib/utils/safe-action';

export const markLoanTemplateAsDefaultAction = configurationAction
  .inputSchema(idObjectSchema)
  .action(async ({ parsedInput, ctx }) => markLoanTemplateAsDefaultUnsafe(ctx.configurationId, parsedInput.id));
