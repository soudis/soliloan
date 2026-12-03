'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { tokenExpiryForUser } from '@/lib/auth-set-password';
import { db } from '@/lib/db';
import { requestAccount } from '@/lib/invites/request-account';
import { sendPasswordResetLink } from '@/lib/password-reset';
import { userNameSchema } from '@/lib/schemas/account';
import { passwordSchema } from '@/lib/schemas/common';
import { hashPassword } from '@/lib/utils/password';
import { actionClient } from '@/lib/utils/safe-action';

/**
 * Set a user's password using a token. Public on purpose: the token is the credential.
 * @param token The password reset token
 * @param password The new password
 * @param name Display name, required when the user has no name yet (new manager invite)
 * @returns Object with success status and message
 */
export const setPasswordAction = actionClient
  .inputSchema(z.object({ token: z.string(), password: z.string(), name: z.string().optional() }))
  .action(async ({ parsedInput: { token, password, name } }) => {
    try {
      if (!passwordSchema.safeParse(password).success) {
        return { success: false, error: 'validation.account.passwordMinLength' };
      }

      // Find the user with the given reset token
      const user = await db.user.findFirst({
        where: {
          OR: [{ passwordResetToken: token }, { inviteToken: token }],
        },
      });

      // Check if the user exists
      if (!user) {
        return { success: false, error: 'Invalid or expired token' };
      }

      // A missing expiry counts as expired, so a token can never outlive its window.
      const expiresAt = tokenExpiryForUser(user, token);

      if (!expiresAt || expiresAt < new Date()) {
        return { success: false, error: 'Token has expired' };
      }

      const needsName = user.name.trim().length === 0;
      let nextName = user.name;
      if (needsName) {
        const parsedName = userNameSchema.safeParse(name);
        if (!parsedName.success) {
          return { success: false, error: 'validation.account.nameRequired' };
        }
        nextName = parsedName.data;
      }

      // Hash the new password
      const hashedPassword = await hashPassword(password);

      // Update the user's password and clear the reset token
      await db.user.update({
        where: { id: user.id },
        data: {
          name: nextName,
          inviteToken: null,
          inviteTokenExpiresAt: null,
          password: hashedPassword,
          passwordResetToken: null,
          passwordResetTokenExpiresAt: null,
        },
      });

      return { success: true };
    } catch (error) {
      console.error('Error setting password:', error);
      return { success: false, error: 'Failed to set password' };
    }
  });

/**
 * Runs a request that may send an email after the response, so the reply is the same, in content and in
 * time, whether or not the email is known. Failures are only logged.
 */
function sendAfterResponse(label: string, send: () => Promise<void>) {
  after(async () => {
    try {
      await send();
    } catch (error) {
      console.error(`Error handling ${label}:`, error);
    }
  });
}

/**
 * Request a password reset for a user. Public on purpose: nobody is signed in yet.
 * @param email The email address of the user
 */
export const requestPasswordResetAction = actionClient
  .inputSchema(z.object({ email: z.string() }))
  .action(async ({ parsedInput: { email } }) => {
    sendAfterResponse('a password reset request', () => sendPasswordResetLink(email));
    return { success: true };
  });

/**
 * Request an Account from the link in a lender email or on the login page. Public on purpose.
 * @param email The email address the Kreditgeber*in is registered with
 * @param projectId The project of the email the link came from, if any
 */
export const requestAccountAction = actionClient
  .inputSchema(z.object({ email: z.string(), projectId: z.string().nullish() }))
  .action(async ({ parsedInput: { email, projectId } }) => {
    sendAfterResponse('an Account request', () => requestAccount(email, projectId));
    return { success: true };
  });
