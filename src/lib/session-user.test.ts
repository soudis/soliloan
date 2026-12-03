import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadSessionUser, refreshTokenUser, type SessionUserDb, type SessionUserRow } from './session-user';

type StoredUser = Omit<SessionUserRow, 'managerOf' | 'lenders'> & { managerOf: string[]; lendsIn: string[] };

/** In-memory stand-in for the one user query the session refresh makes. */
function fakeDb(initial: StoredUser[]) {
  const users = new Map(initial.map((user) => [user.id, { ...user }]));
  const client: SessionUserDb = {
    user: {
      findUnique: async ({ where }) => {
        const user = users.get(where.id);
        if (!user) return null;
        const { managerOf, lendsIn, ...rest } = user;
        return {
          ...rest,
          managerOf: managerOf.map((id) => ({ id })),
          lenders: lendsIn.map((projectId) => ({ projectId })),
        };
      },
    },
  };
  return { users, client };
}

function stored(users: Map<string, StoredUser>, id = 'user-1'): StoredUser {
  const user = users.get(id);
  assert.ok(user, `no stored user ${id}`);
  return user;
}

function storedUser(overrides: Partial<StoredUser> = {}): StoredUser {
  return {
    id: 'user-1',
    name: 'Vera Verwalterin',
    email: 'vera@example.org',
    image: null,
    isAdmin: false,
    language: 'de',
    managerOf: [],
    lendsIn: [],
    ...overrides,
  };
}

/** The token as it looks after login: rights copied from the database at that moment. */
async function tokenAtLogin(db: SessionUserDb, userId: string) {
  const user = await loadSessionUser(db, userId);
  assert.ok(user);
  return { sub: userId, user };
}

function refresh<Token extends { sub?: string; user?: unknown }>(db: SessionUserDb, token: Token) {
  return refreshTokenUser(token, (userId) => loadSessionUser(db, userId));
}

describe('refreshTokenUser', () => {
  it('drops a project from managerOf once the Verwalter*in is removed from it', async () => {
    const { users, client } = fakeDb([storedUser({ managerOf: ['project-a', 'project-b'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    stored(users).managerOf = ['project-b'];
    const refreshed = await refresh(client, token);

    assert.deepEqual(refreshed?.user.managerOf, ['project-b']);
    assert.equal(refreshed?.user.isManager, true);
  });

  it('ends the manager role when the last project is removed', async () => {
    const { users, client } = fakeDb([storedUser({ managerOf: ['project-a'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    stored(users).managerOf = [];
    const refreshed = await refresh(client, token);

    assert.deepEqual(refreshed?.user.managerOf, []);
    assert.equal(refreshed?.user.isManager, false);
  });

  it('revokes Admin rights without a new login', async () => {
    const { users, client } = fakeDb([storedUser({ isAdmin: true })]);
    const token = await tokenAtLogin(client, 'user-1');
    assert.equal(token.user.isAdmin, true);

    stored(users).isAdmin = false;
    const refreshed = await refresh(client, token);

    assert.equal(refreshed?.user.isAdmin, false);
    assert.equal(refreshed?.user.isManager, false);
  });

  it('grants Admin and Verwalter*in rights without a new login', async () => {
    const { users, client } = fakeDb([storedUser()]);
    const token = await tokenAtLogin(client, 'user-1');

    stored(users).managerOf = ['project-a'];
    stored(users).isAdmin = true;
    const refreshed = await refresh(client, token);

    assert.equal(refreshed?.user.isAdmin, true);
    assert.equal(refreshed?.user.isManager, true);
    assert.deepEqual(refreshed?.user.managerOf, ['project-a']);
  });

  it('refreshes the projects a Kreditgeber*in lends in', async () => {
    const { users, client } = fakeDb([storedUser({ lendsIn: ['project-a'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    stored(users).lendsIn = ['project-a', 'project-b', 'project-b'];
    const refreshed = await refresh(client, token);

    assert.deepEqual(refreshed?.user.loanedToProjects, ['project-a', 'project-b']);
  });

  it('ends the session when the user no longer exists', async () => {
    const { users, client } = fakeDb([storedUser({ isAdmin: true })]);
    const token = await tokenAtLogin(client, 'user-1');

    users.delete('user-1');

    assert.equal(await refresh(client, token), null);
  });

  it('keeps the rest of the token', async () => {
    const { client } = fakeDb([storedUser()]);
    const token = { ...(await tokenAtLogin(client, 'user-1')), exp: 123 };

    const refreshed = await refresh(client, token);

    assert.equal(refreshed?.sub, 'user-1');
    assert.equal(refreshed?.exp, 123);
  });

  it('leaves a token without a user id unchanged', async () => {
    const { client } = fakeDb([]);
    const token = { name: 'anonymous', user: undefined };

    assert.deepEqual(await refresh(client, token), token);
  });
});
