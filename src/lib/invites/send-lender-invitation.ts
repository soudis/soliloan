import 'server-only';

import { db } from '@/lib/db';
import { type LenderInviteContext, sendAccountRequestEmail, sendPasswordInvitationEmail } from '@/lib/email';
import { getInviteValidDays } from '@/lib/env';
import { generateToken } from '@/lib/token';

/**
 * Sends a Kreditgeber*in a fresh set-password token: the project's invite email when a manager invites
 * (`invite`), or the Account request email when they asked for an Account themselves (`accountRequest`).
 * Trusts the caller: either a manager of the project, or the public Account request,
 * which only sends to the address stored for the Kreditgeber*in.
 */
export async function sendLenderInvitationUnsafe(lenderId: string, purpose: 'invite' | 'accountRequest' = 'invite') {
  const lender = await db.lender.findUnique({
    where: { id: lenderId },
    include: {
      user: true,
      project: {
        include: {
          configuration: true,
        },
      },
    },
  });

  if (!lender) {
    throw new Error('Lender not found');
  }

  if (!lender.user || !lender.email) {
    throw new Error('User not found for this lender');
  }

  const user = lender.user;
  const token = generateToken();

  const expirationDate = new Date();
  expirationDate.setDate(expirationDate.getDate() + getInviteValidDays());

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: token,
      passwordResetTokenExpiresAt: expirationDate,
    },
  });

  const lenderContext: LenderInviteContext = {
    lenderId: lender.id,
    lenderName: user.name || lender.firstName || 'User',
    lenderEmail: lender.email,
    projectId: lender.project.id,
    projectName: lender.project.configuration.name,
    configData: lender.project.configuration as unknown as Record<string, unknown>,
  };

  const sendEmail = purpose === 'accountRequest' ? sendAccountRequestEmail : sendPasswordInvitationEmail;
  await sendEmail(
    lender.email,
    user.name || lender.firstName || 'User',
    token,
    user.language || 'de',
    lender.project.configuration.name,
    lenderContext,
  );

  // Only after the send: a failed send must not start the Account request cooldown.
  await db.user.update({ where: { id: user.id }, data: { lastInvited: new Date() } });

  return { projectId: lender.project.id };
}
