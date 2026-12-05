'use server';

import { z } from 'zod';
import { getContractFormOptionsUnsafe } from '@/lib/templates/contract-form-templates';
import { projectAction } from '@/lib/utils/safe-action';

/** Contract templates with Formularfelder, Emissionen and Kreditvorlagen for the Vertragsformular dialog. */
export const getContractFormOptionsAction = projectAction
  .inputSchema(z.object({ projectId: z.string() }))
  .action(async ({ ctx }) => getContractFormOptionsUnsafe(ctx.projectId));
