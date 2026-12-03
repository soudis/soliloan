'use server';

import { z } from 'zod';
import { tokenExpiryForUser } from '@/lib/auth-set-password';
import { db } from '@/lib/db';
import { EMAIL_SEND_FAILED, sendPasswordResetEmail } from '@/lib/email';
import { chooseAccountRequest } from '@/lib/invites/account-request';
import { sendLenderInvitationUnsafe } from '@/lib/invites/send-lender-invitation';
import { userNameSchema } from '@/lib/schemas/account';
import { passwordSchema } from '@/lib/schemas/common';
import { generateToken } from '@/lib/token';
import { normalizeStoredEmail } from '@/lib/utils/email';
import { hashPassword } from '@/lib/utils/password';
import { actionClient } from '@/lib/utils/safe-action';

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const PASSWORD_RESET_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * Cooldown only applies to a live 1-hour password-reset token.
 * Manager/lender invites reuse `passwordResetTokenExpiresAt` with a multi-day TTL;
 * those must not suppress reset emails.
 */
function isPasswordResetInCooldown(passwordResetTokenExpiresAt: Date | null, now = Date.now()): boolean {
  if (!passwordResetTokenExpiresAt) return false;
  const remainingMs = passwordResetTokenExpiresAt.getTime() - now;
  if (remainingMs <= 0 || remainingMs > PASSWORD_RESET_TTL_MS) return false;
  return remainingMs > PASSWORD_RESET_TTL_MS - PASSWORD_RESET_COOLDOWN_MS;
}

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

type PasswordResetResult = { success: true } | { success: false; error: string };

/** Sends a password reset link unless one went out in the last minutes. Never says whether the email is known. */
async function requestPasswordReset(email: string): Promise<PasswordResetResult> {
  try {
    const normalizedEmail = normalizeStoredEmail(email);
    // Get the user from the database
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        name: true,
        language: true,
        passwordResetTokenExpiresAt: true,
      },
    });

    if (!user?.email) {
      return { success: true }; // Return success even if user not found for security
    }

    if (isPasswordResetInCooldown(user.passwordResetTokenExpiresAt)) {
      return { success: true };
    }

    // Generate a token for password reset
    const token = generateToken();
    const expirationDate = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    // Update the user with the token and expiration date
    await db.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: token,
        passwordResetTokenExpiresAt: expirationDate,
      },
    });

    // Send the password reset email with the user's language preference
    await sendPasswordResetEmail(user.email, user.name, token, user.id, user.language || 'de');

    return { success: true };
  } catch (error) {
    console.error('Error requesting password reset:', error);
    if (error instanceof Error && error.message === EMAIL_SEND_FAILED) {
      return { success: false, error: EMAIL_SEND_FAILED };
    }
    return { success: false, error: 'Failed to request password reset' };
  }
}

/**
 * Request a password reset for a user. Public on purpose: nobody is signed in yet.
 * @param email The email address of the user
 * @returns Object with success status and message
 */
export const requestPasswordResetAction = actionClient
  .inputSchema(z.object({ email: z.string() }))
  .action(async ({ parsedInput: { email } }) => requestPasswordReset(email));

/**
 * Request an Account from the link in a lender email or on the login page. Public on purpose.
 * A Kreditgeber*in without an Account gets the project's invite, someone with one a password reset;
 * the answer is the same in every case, so the page does not reveal which emails are known.
 */
export const requestAccountAction = actionClient
  .inputSchema(z.object({ email: z.string(), projectId: z.string().nullish() }))
  .action(async ({ parsedInput: { email, projectId } }): Promise<PasswordResetResult> => {
    try {
      const user = await db.user.findUnique({
        where: { email: normalizeStoredEmail(email) },
        select: {
          password: true,
          lastInvited: true,
          lenders: {
            select: {
              id: true,
              projectId: true,
              loans: { select: { signDate: true }, orderBy: { signDate: 'desc' }, take: 1 },
            },
          },
        },
      });

      const outcome = chooseAccountRequest(
        user && {
          hasPassword: user.password !== null,
          lastInvited: user.lastInvited,
          lenders: user.lenders.map((lender) => ({
            id: lender.id,
            projectId: lender.projectId,
            latestSignDate: lender.loans[0]?.signDate ?? null,
          })),
        },
        { projectId, now: new Date() },
      );

      if (outcome.kind === 'reset') return requestPasswordReset(email);
      if (outcome.kind === 'invite') await sendLenderInvitationUnsafe(outcome.lenderId);
      return { success: true };
    } catch (error) {
      console.error('Error requesting an account:', error);
      if (error instanceof Error && error.message === EMAIL_SEND_FAILED) {
        return { success: false, error: EMAIL_SEND_FAILED };
      }
      return { success: false, error: 'Failed to request an account' };
    }
  });
