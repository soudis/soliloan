import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nextBeatAfter } from './chiptune';

describe('nextBeatAfter', () => {
  // 120 bpm: one beat every half second, the pass started at t = 10 s.
  it('switches on the next beat of the playing theme', () => {
    assert.equal(nextBeatAfter(10, 120, 11.2), 11.5);
  });

  it('keeps a time that already falls on a beat', () => {
    assert.equal(nextBeatAfter(10, 120, 12), 12);
  });

  it('waits for the pass to begin when it starts later', () => {
    assert.equal(nextBeatAfter(10, 120, 9.9), 10);
  });
});
