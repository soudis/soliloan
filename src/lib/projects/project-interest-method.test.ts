import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { InterestMethod } from '@prisma/client';

import {
  formatProjectInterestMethod,
  listInterestMethods,
  planInterestMethodChange,
  requireInterestMethod,
} from './project-interest-method';

const project = {
  id: 'proj_1',
  slug: 'demo',
  configuration: {
    id: 'cfg_1',
    name: 'Demo',
    interestMethod: InterestMethod.ACT_360_COMPOUND,
    altInterestMethods: [InterestMethod.ACT_365_COMPOUND],
  },
  loans: [
    { altInterestMethod: null, _count: { _all: 4 } },
    { altInterestMethod: InterestMethod.ACT_360_COMPOUND, _count: { _all: 2 } },
  ],
  templates: [{ altInterestMethod: InterestMethod.ACT_360_COMPOUND, _count: { _all: 1 } }],
};

describe('listInterestMethods', () => {
  it('returns every InterestMethod value', () => {
    assert.deepEqual(listInterestMethods(), [
      'ACT_365_NOCOMPOUND',
      'E30_360_NOCOMPOUND',
      'ACT_360_NOCOMPOUND',
      'ACT_ACT_NOCOMPOUND',
      'ACT_365_COMPOUND',
      'E30_360_COMPOUND',
      'ACT_360_COMPOUND',
      'ACT_ACT_COMPOUND',
    ]);
  });
});

describe('requireInterestMethod', () => {
  it('accepts a known method', () => {
    assert.equal(requireInterestMethod('ACT_365_NOCOMPOUND'), InterestMethod.ACT_365_NOCOMPOUND);
  });

  it('rejects an unknown method', () => {
    assert.throws(() => requireInterestMethod('daily'), /Unknown interest method: daily/);
  });
});

describe('planInterestMethodChange', () => {
  it('leaves matching loans unchanged unless --loans is set', () => {
    const plan = planInterestMethodChange(project, InterestMethod.ACT_365_COMPOUND, { loans: false });
    assert.equal(plan.alreadySet, false);
    assert.equal(plan.followingLoans, 4);
    assert.equal(plan.matchingLoans, 2);
    assert.equal(plan.matchingTemplates, 1);
    assert.equal(plan.updateStoredOverrides, false);
  });

  it('marks stored overrides for update when --loans is set', () => {
    const plan = planInterestMethodChange(project, InterestMethod.ACT_365_COMPOUND, { loans: true });
    assert.equal(plan.updateStoredOverrides, true);
  });

  it('reports when the project already uses the method', () => {
    const plan = planInterestMethodChange(project, InterestMethod.ACT_360_COMPOUND, { loans: true });
    assert.equal(plan.alreadySet, true);
  });
});

describe('formatProjectInterestMethod', () => {
  it('prints the project method and override counts', () => {
    assert.equal(
      formatProjectInterestMethod(project),
      [
        'Project: Demo (demo)',
        'Id: proj_1',
        'Interest method: ACT_360_COMPOUND',
        'Alternative methods: ACT_365_COMPOUND',
        '',
        'Loans:',
        '  4 follow the project method',
        '  2 ACT_360_COMPOUND',
        '',
        'Loan templates:',
        '  0 follow the project method',
        '  1 ACT_360_COMPOUND',
      ].join('\n'),
    );
  });
});
