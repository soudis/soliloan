'use server';

import { revalidatePath } from 'next/cache';
import { sendLenderInvitationUnsafe } from '@/lib/invites/send-lender-invitation';
import { lenderIdSchema } from '@/lib/schemas/common';
import { lenderAction } from '@/lib/utils/safe-action';

/**
 * Send an invitation email to a user to set their password
 * Refactored to use lender context for valid authorization
 */
export const sendInvitationEmailAction = lenderAction
  .inputSchema(lenderIdSchema)
  .action(async ({ parsedInput: { lenderId } }) => {
    const { projectId } = await sendLenderInvitationUnsafe(lenderId);

    // Revalidate the lender page to update the lastInvited timestamp
    revalidatePath(`/${projectId}/lenders/${lenderId}`);

    return { success: true };
  });
