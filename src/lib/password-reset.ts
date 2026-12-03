import 'server-only';

import { db } from '@/lib/db';
import { sendPasswordResetEmail } from '@/lib/email';
import { generateToken } from '@/lib/token';
import { normalizeStoredEmail } from '@/lib/utils/email';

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
 * Sends a password reset link to the person with this email, unless one went out in the last minutes.
 * Public on purpose: it only ever writes to the stored address. Throws when sending fails.
 */
export async function sendPasswordResetLink(email: string): Promise<void> {
  const user = await db.user.findUnique({
    where: { email: normalizeStoredEmail(email) },
    select: {
      id: true,
      email: true,
      name: true,
      language: true,
      passwordResetTokenExpiresAt: true,
    },
  });

  if (!user?.email) return;
  if (isPasswordResetInCooldown(user.passwordResetTokenExpiresAt)) return;

  const token = generateToken();
  await db.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: token,
      passwordResetTokenExpiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    },
  });

  await sendPasswordResetEmail(user.email, user.name, token, user.id, user.language || 'de');
}
