import 'server-only';

import { db } from '@/lib/db';
import { chooseAccountRequest } from '@/lib/invites/account-request';
import { sendLenderInvitationUnsafe } from '@/lib/invites/send-lender-invitation';
import { sendPasswordResetLink } from '@/lib/password-reset';
import { normalizeStoredEmail } from '@/lib/utils/email';

/**
 * Handles a request from the Account request page: a Kreditgeber*in without an Account gets the Account
 * request email of the linked project (or of the one with their newest Kreditvertrag), someone with an Account a
 * password reset. Public on purpose: it only ever sends to the address stored for that person.
 */
export async function requestAccount(email: string, projectId?: string | null): Promise<void> {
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

  if (outcome.kind === 'reset') await sendPasswordResetLink(email);
  if (outcome.kind === 'invite') await sendLenderInvitationUnsafe(outcome.lenderId, 'accountRequest');
}
