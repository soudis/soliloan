import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { designFingerprint } from './design-fingerprint';

describe('designFingerprint', () => {
  it('ignores key order, as the database does not keep it', () => {
    assert.equal(
      designFingerprint({ a: 1, b: { c: [1, { d: 'x', e: true }] } }),
      designFingerprint({ b: { c: [1, { e: true, d: 'x' }] }, a: 1 }),
    );
  });

  it('changes when a value changes', () => {
    assert.notEqual(designFingerprint({ text: 'Kredit' }), designFingerprint({ text: 'Kredite' }));
  });

  it('keeps array order', () => {
    assert.notEqual(designFingerprint([1, 2]), designFingerprint([2, 1]));
  });
});
