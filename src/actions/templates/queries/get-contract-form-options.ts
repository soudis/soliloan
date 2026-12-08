'use server';

import { z } from 'zod';
import { CONTRACT_FORM_KINDS } from '@/lib/templates/contract-form';
import { getContractFormOptionsUnsafe } from '@/lib/templates/contract-form-templates';
import { projectAction } from '@/lib/utils/safe-action';

/** Templates with Formularfelder of one kind, Emissionen and Kreditvorlagen for the documents dialog. */
export const getContractFormOptionsAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), kind: z.enum(CONTRACT_FORM_KINDS).default('contract') }))
  .action(async ({ ctx, parsedInput }) => getContractFormOptionsUnsafe(ctx.projectId, parsedInput.kind));
