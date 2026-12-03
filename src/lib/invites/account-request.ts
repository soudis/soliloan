/** At most one invite per person in this window, so the public Account request page cannot flood an inbox. */
export const ACCOUNT_REQUEST_COOLDOWN_MS = 5 * 60 * 1000;

export type AccountRequestUser = {
  hasPassword: boolean;
  lastInvited: Date | null;
  /** The person's Kreditgeber*in entries, with the date of their newest Kreditvertrag. */
  lenders: { id: string; projectId: string; latestSignDate: Date | null }[];
};

export type AccountRequestOutcome = { kind: 'none' } | { kind: 'reset' } | { kind: 'invite'; lenderId: string };

/**
 * Decides what a request on the Account request page sends.
 * Someone with an Account gets a password reset; a Kreditgeber*in without one gets the invite of the
 * linked project, or of the project with their newest Kreditvertrag.
 */
export function chooseAccountRequest(
  user: AccountRequestUser | null,
  { projectId, now }: { projectId?: string | null; now: Date },
): AccountRequestOutcome {
  if (!user) return { kind: 'none' };
  if (user.hasPassword) return { kind: 'reset' };

  if (user.lastInvited && now.getTime() - user.lastInvited.getTime() < ACCOUNT_REQUEST_COOLDOWN_MS) {
    return { kind: 'none' };
  }

  const lender = projectId
    ? user.lenders.find((entry) => entry.projectId === projectId)
    : [...user.lenders].sort((a, b) => (b.latestSignDate?.getTime() ?? 0) - (a.latestSignDate?.getTime() ?? 0))[0];

  return lender ? { kind: 'invite', lenderId: lender.id } : { kind: 'none' };
}
