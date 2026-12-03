import type { Prisma } from '@prisma/client';
import type { User } from 'next-auth';

/**
 * The session user: who is signed in and what they may do. Built from the database at login and
 * again on every request, so a change of rights takes effect without a new login (ADR 0017).
 */
export type SessionUser = User & { id: string };

export const sessionUserSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  isAdmin: true,
  language: true,
  managerOf: { select: { id: true } },
  lenders: { select: { projectId: true } },
} as const satisfies Prisma.UserSelect;

/** The fields of a user row the session user is built from. */
export type SessionUserRow = Prisma.UserGetPayload<{ select: typeof sessionUserSelect }>;

/** The part of an Auth.js session token the refresh reads. */
export type SessionToken = { sub?: string; user?: unknown };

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

function tokenUserId(token: SessionToken): string | undefined {
  const { user } = token;
  if (user && typeof user === 'object' && 'id' in user && typeof user.id === 'string') {
    return user.id;
  }
  return token.sub;
}

/** The token's user with every right removed: who they are, but nothing they may do. */
function withoutRights(token: SessionToken, userId: string): SessionUser {
  const user = token.user && typeof token.user === 'object' ? (token.user as Partial<SessionUser>) : {};
  return {
    id: userId,
    name: user.name,
    email: user.email,
    image: user.image,
    isAdmin: false,
    isManager: false,
    managerOf: [],
    loanedToProjects: [],
    language: user.language ?? process.env.DIRECTLOAN_DEFAULT_LANGUAGE ?? 'de',
  };
}

/**
 * Replaces the user in a session token with a fresh one from the database (ADR 0017). Returns null,
 * which ends the session, when the token names no user or the user no longer exists. When the
 * database fails, the session stays but carries no rights for this request; the next request
 * loads them again.
 */
export async function refreshTokenUser<Token extends SessionToken>(
  token: Token,
  loadUser: (userId: string) => Promise<SessionUser | null>,
): Promise<(Token & { user: SessionUser }) | null> {
  const userId = tokenUserId(token);
  if (!userId) {
    return null;
  }
  try {
    const user = await loadUser(userId);
    return user ? { ...token, user } : null;
  } catch (error) {
    console.error('Could not refresh the session user, dropping rights for this request', error);
    return { ...token, user: withoutRights(token, userId) };
  }
}
