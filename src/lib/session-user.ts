import type { User as UserRow } from '@prisma/client';
import type { User } from 'next-auth';

/**
 * The session user: who is signed in and what they may do. Built from the database at login and
 * again on every request, so a change of rights takes effect without a new login (ADR 0016).
 */
export type SessionUser = User & { id: string };

/** The fields of a user row the session user is built from. */
export type SessionUserRow = Pick<UserRow, 'id' | 'name' | 'email' | 'image' | 'isAdmin' | 'language'> & {
  managerOf: { id: string }[];
  lenders: { projectId: string }[];
};

export const sessionUserSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  isAdmin: true,
  language: true,
  managerOf: { select: { id: true } },
  lenders: { select: { projectId: true } },
} as const;

/** The one query the refresh needs, so tests can pass an in-memory stand-in. */
export type SessionUserDb = {
  user: {
    findUnique(args: { where: { id: string }; select: typeof sessionUserSelect }): Promise<SessionUserRow | null>;
  };
};

export function toSessionUser(row: SessionUserRow): SessionUser {
  const isAdmin = row.isAdmin ?? false;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    image: row.image,
    isAdmin,
    isManager: isAdmin || row.managerOf.length > 0,
    managerOf: row.managerOf.map((project) => project.id),
    loanedToProjects: [...new Set(row.lenders.map((lender) => lender.projectId))],
    language: row.language ?? process.env.DIRECTLOAN_DEFAULT_LANGUAGE ?? 'de',
  };
}

export async function loadSessionUser(db: SessionUserDb, userId: string): Promise<SessionUser | null> {
  const row = await db.user.findUnique({ where: { id: userId }, select: sessionUserSelect });
  return row ? toSessionUser(row) : null;
}

function tokenUserId(token: { sub?: string; user?: unknown }): string | undefined {
  const { user } = token;
  if (user && typeof user === 'object' && 'id' in user && typeof user.id === 'string') {
    return user.id;
  }
  return token.sub;
}

/**
 * Replaces the user in a session token with a fresh one from the database. Returns null, which ends
 * the session, when the user no longer exists. A token without a user id is returned unchanged.
 */
export async function refreshTokenUser<Token extends { sub?: string; user?: unknown }>(
  token: Token,
  loadUser: (userId: string) => Promise<SessionUser | null>,
): Promise<(Token & { user: SessionUser }) | Token | null> {
  const userId = tokenUserId(token);
  if (!userId) {
    return token;
  }
  const user = await loadUser(userId);
  return user ? { ...token, user } : null;
}
