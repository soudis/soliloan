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

function userRow(users: Map<string, StoredUser>, id = 'user-1'): StoredUser {
  const user = users.get(id);
  assert.ok(user, `no stored user ${id}`);
  return user;
}

function newUserRow(overrides: Partial<StoredUser> = {}): StoredUser {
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
    const { users, client } = fakeDb([newUserRow({ managerOf: ['project-a', 'project-b'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    userRow(users).managerOf = ['project-b'];
    const refreshed = await refresh(client, token);

    assert.deepEqual(refreshed?.user.managerOf, ['project-b']);
    assert.equal(refreshed?.user.isManager, true);
  });

  it('ends the manager role when the last project is removed', async () => {
    const { users, client } = fakeDb([newUserRow({ managerOf: ['project-a'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    userRow(users).managerOf = [];
    const refreshed = await refresh(client, token);

    assert.deepEqual(refreshed?.user.managerOf, []);
    assert.equal(refreshed?.user.isManager, false);
  });

  it('revokes Admin rights without a new login', async () => {
    const { users, client } = fakeDb([newUserRow({ isAdmin: true })]);
    const token = await tokenAtLogin(client, 'user-1');
    assert.equal(token.user.isAdmin, true);

    userRow(users).isAdmin = false;
    const refreshed = await refresh(client, token);

    assert.equal(refreshed?.user.isAdmin, false);
    assert.equal(refreshed?.user.isManager, false);
  });

  it('grants Admin and Verwalter*in rights without a new login', async () => {
    const { users, client } = fakeDb([newUserRow()]);
    const token = await tokenAtLogin(client, 'user-1');

    userRow(users).managerOf = ['project-a'];
    userRow(users).isAdmin = true;
    const refreshed = await refresh(client, token);

    assert.equal(refreshed?.user.isAdmin, true);
    assert.equal(refreshed?.user.isManager, true);
    assert.deepEqual(refreshed?.user.managerOf, ['project-a']);
  });

  it('refreshes the projects a Kreditgeber*in lends in', async () => {
    const { users, client } = fakeDb([newUserRow({ lendsIn: ['project-a'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    userRow(users).lendsIn = ['project-a', 'project-b', 'project-b'];
    const refreshed = await refresh(client, token);

    assert.deepEqual(refreshed?.user.loanedToProjects, ['project-a', 'project-b']);
  });

  it('ends the session when the user no longer exists', async () => {
    const { users, client } = fakeDb([newUserRow({ isAdmin: true })]);
    const token = await tokenAtLogin(client, 'user-1');

    users.delete('user-1');

    assert.equal(await refresh(client, token), null);
  });

  it('keeps the rest of the token', async () => {
    const { client } = fakeDb([newUserRow()]);
    const token = { ...(await tokenAtLogin(client, 'user-1')), exp: 123 };

    const refreshed = await refresh(client, token);

    assert.equal(refreshed?.sub, 'user-1');
    assert.equal(refreshed?.exp, 123);
  });

  it('ends the session when the token carries no user id', async () => {
    const { client } = fakeDb([]);

    assert.equal(await refresh(client, { name: 'anonymous', user: undefined }), null);
  });

  it('keeps the session but drops all rights for this request when the database fails', async (t) => {
    const logged = t.mock.method(console, 'error', () => {});
    const { client } = fakeDb([newUserRow({ isAdmin: true, managerOf: ['project-a'], lendsIn: ['project-b'] })]);
    const token = await tokenAtLogin(client, 'user-1');

    const refreshed = await refreshTokenUser(token, async () => {
      throw new Error('connection refused');
    });

    assert.equal(refreshed?.user.id, 'user-1');
    assert.equal(refreshed?.user.email, 'vera@example.org');
    assert.equal(refreshed?.user.isAdmin, false);
    assert.equal(refreshed?.user.isManager, false);
    assert.deepEqual(refreshed?.user.managerOf, []);
    assert.deepEqual(refreshed?.user.loanedToProjects, []);
    assert.equal(logged.mock.callCount(), 1);
  });
});
