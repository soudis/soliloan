'use server';

import { upsertLoanTemplateUnsafe } from '@/lib/loan-templates/mutations';
import { loanTemplateFormSchema } from '@/lib/schemas/configuration';
import { configurationAction } from '@/lib/utils/safe-action';

export const upsertLoanTemplateAction = configurationAction
  .inputSchema(loanTemplateFormSchema)
  .action(async ({ parsedInput, ctx }) => upsertLoanTemplateUnsafe(ctx.configurationId, parsedInput));
