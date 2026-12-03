import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nextBeatAfter, retimePass } from './chiptune';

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

describe('retimePass', () => {
  it('keeps the beat that is playing at the change, so a faster wave carries on in place', () => {
    // 120 bpm from t = 10 s: at t = 12 s the theme is on beat 4. At 150 bpm beat 4 must still
    // land on t = 12 s.
    const passStart = retimePass(10, 120, 150, 12);
    assert.equal(passStart + 4 * (60 / 150), 12);
  });
});
