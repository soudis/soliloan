import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseInterestMethodGetArgs,
  parseInterestMethodListArgs,
  parseInterestMethodSetArgs,
} from './interest-method-args';

describe('parseInterestMethodListArgs', () => {
  it('accepts no arguments', () => {
    assert.deepEqual(parseInterestMethodListArgs([]), {});
  });

  it('rejects extra arguments', () => {
    assert.throws(() => parseInterestMethodListArgs(['ACT_360_COMPOUND']), /takes no arguments/);
  });
});

describe('parseInterestMethodGetArgs', () => {
  it('reads --slug', () => {
    assert.deepEqual(parseInterestMethodGetArgs(['--slug', 'demo']), { slug: 'demo' });
  });

  it('requires --slug', () => {
    assert.throws(() => parseInterestMethodGetArgs([]), /--slug is required/);
  });
});

describe('parseInterestMethodSetArgs', () => {
  it('reads the method after --slug', () => {
    assert.deepEqual(parseInterestMethodSetArgs(['--slug', 'demo', 'ACT_360_COMPOUND']), {
      slug: 'demo',
      method: 'ACT_360_COMPOUND',
      dryRun: false,
      loans: false,
    });
  });

  it('reads the method before --slug', () => {
    assert.deepEqual(parseInterestMethodSetArgs(['ACT_360_COMPOUND', '--slug', 'demo', '--dry-run', '--loans']), {
      slug: 'demo',
      method: 'ACT_360_COMPOUND',
      dryRun: true,
      loans: true,
    });
  });

  it('requires a method', () => {
    assert.throws(() => parseInterestMethodSetArgs(['--slug', 'demo']), /method is required/);
  });
});
