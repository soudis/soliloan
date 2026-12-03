import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type AccountRequestUser, chooseAccountRequest } from './account-request';

const now = new Date('2026-12-03T12:00:00Z');
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

function user(overrides: Partial<AccountRequestUser> = {}): AccountRequestUser {
  return {
    hasPassword: false,
    lastInvited: null,
    lenders: [
      { id: 'lender-none', projectId: 'p0', latestSignDate: null },
      { id: 'lender-old', projectId: 'p1', latestSignDate: new Date('2024-01-01') },
      { id: 'lender-new', projectId: 'p2', latestSignDate: new Date('2026-01-01') },
    ],
    ...overrides,
  };
}

describe('chooseAccountRequest', () => {
  it('sends nothing for an unknown email', () => {
    assert.deepEqual(chooseAccountRequest(null, { now }), { kind: 'none' });
  });

  it('sends a password reset to someone who already has an Account', () => {
    assert.deepEqual(chooseAccountRequest(user({ hasPassword: true }), { projectId: 'p1', now }), { kind: 'reset' });
  });

  it('invites the Kreditgeber*in of the linked project', () => {
    assert.deepEqual(chooseAccountRequest(user(), { projectId: 'p1', now }), {
      kind: 'invite',
      lenderId: 'lender-old',
    });
  });

  it('sends nothing when the person is no Kreditgeber*in of the linked project', () => {
    assert.deepEqual(chooseAccountRequest(user(), { projectId: 'p3', now }), { kind: 'none' });
  });

  it('uses the entry with the newest Kreditvertrag without a project', () => {
    assert.deepEqual(chooseAccountRequest(user(), { now }), { kind: 'invite', lenderId: 'lender-new' });
  });

  it('sends nothing to someone who is no Kreditgeber*in', () => {
    assert.deepEqual(chooseAccountRequest(user({ lenders: [] }), { now }), { kind: 'none' });
  });

  it('sends at most one invite every 5 minutes', () => {
    assert.deepEqual(chooseAccountRequest(user({ lastInvited: minutesAgo(4) }), { now }), { kind: 'none' });
    assert.deepEqual(chooseAccountRequest(user({ lastInvited: minutesAgo(6) }), { now }), {
      kind: 'invite',
      lenderId: 'lender-new',
    });
  });
});
