'use server';

import { deleteLoanTemplateUnsafe } from '@/lib/loan-templates/mutations';
import { idObjectSchema } from '@/lib/schemas/common';
import { configurationAction } from '@/lib/utils/safe-action';

export const deleteLoanTemplateAction = configurationAction
  .inputSchema(idObjectSchema)
  .action(async ({ parsedInput, ctx }) => deleteLoanTemplateUnsafe(ctx.configurationId, parsedInput.id));
