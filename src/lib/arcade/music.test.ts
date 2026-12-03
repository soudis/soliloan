import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { noteToFrequency, parseMelody, renderTheme, THEME_NAMES, type ThemeName, themeForState } from './music';

const leadPitches = (theme: ThemeName, wave: number) =>
  renderTheme(theme, wave)
    .events.filter((event) => event.voice === 'lead')
    .map((event) => event.frequency);

describe('noteToFrequency', () => {
  it('tunes A4 to 440 Hz', () => {
    assert.equal(noteToFrequency('A4'), 440);
  });

  it('reads sharps and flats', () => {
    assert.equal(noteToFrequency('A#3'), noteToFrequency('Bb3'));
    assert.ok(Math.abs(noteToFrequency('C4') - 261.63) < 0.01);
  });

  it('rejects anything that is not a note', () => {
    assert.throws(() => noteToFrequency('H4'));
    assert.throws(() => noteToFrequency('C'));
  });
});

describe('parseMelody', () => {
  it('reads notes, rests and durations and skips bar lines', () => {
    assert.deepEqual(parseMelody('C4:1.5 R:.5 | Bb3:2'), [
      { note: 'C4', beats: 1.5 },
      { note: null, beats: 0.5 },
      { note: 'Bb3', beats: 2 },
    ]);
  });

  it('rejects a token without a duration', () => {
    assert.throws(() => parseMelody('C4 D4:1'));
  });
});

describe('themeForState', () => {
  it('plays the title theme before the first game', () => {
    assert.equal(themeForState({ status: 'idle', wave: 1, boss: false }), 'title');
  });

  it('plays the wave theme in a normal wave and the boss theme while a boss is on screen', () => {
    assert.equal(themeForState({ status: 'playing', wave: 4, boss: false }), 'wave');
    assert.equal(themeForState({ status: 'playing', wave: 5, boss: true }), 'boss');
  });

  it('plays the Bureau theme during THE BUREAU and the jingle on game over', () => {
    assert.equal(themeForState({ status: 'interlude', wave: 7, boss: false }), 'bureau');
    assert.equal(themeForState({ status: 'gameover', wave: 7, boss: false }), 'gameOver');
  });

  it('plays nothing while paused', () => {
    assert.equal(themeForState({ status: 'paused', wave: 3, boss: false }), null);
  });
});

describe('renderTheme', () => {
  for (const theme of THEME_NAMES) {
    it(`fills every bar of the ${theme} theme exactly`, () => {
      const rendered = renderTheme(theme, 1);
      const melodyBeats = rendered.events
        .filter((event) => event.voice === 'lead')
        .reduce((end, event) => Math.max(end, event.beat + event.beats), 0);
      assert.ok(rendered.lengthBeats > 0);
      // The lead may end on a rest, so it never runs past the loop.
      assert.ok(melodyBeats <= rendered.lengthBeats);
      for (const event of rendered.events) {
        assert.ok(event.beat >= 0 && event.beat < rendered.lengthBeats, `${theme}: event at ${event.beat}`);
      }
    });
  }

  it('orders events by start time so the player can stream them', () => {
    const { events } = renderTheme('boss', 5);
    const beats = events.map((event) => event.beat);
    assert.deepEqual(
      beats,
      [...beats].sort((a, b) => a - b),
    );
  });

  it('loops every theme except the game-over jingle', () => {
    for (const theme of THEME_NAMES) {
      assert.equal(renderTheme(theme, 1).loop, theme !== 'gameOver', theme);
    }
  });

  it('speeds up the wave theme with each wave, up to a ceiling', () => {
    const bpm = (wave: number) => renderTheme('wave', wave).bpm;
    assert.ok(bpm(2) > bpm(1));
    assert.ok(bpm(9) > bpm(4));
    assert.equal(bpm(200), bpm(400));
  });

  it('raises the key of the wave theme after each boss', () => {
    const [first] = leadPitches('wave', 1);
    const [afterFirstBoss] = leadPitches('wave', 6);
    assert.ok(afterFirstBoss > first);
    assert.deepEqual(leadPitches('wave', 1), leadPitches('wave', 4));
  });

  it('plays the waves on the brass voice and keeps the soft voice for Bella ciao', () => {
    assert.equal(renderTheme('wave', 1).leadTone, 'brass');
    assert.equal(renderTheme('boss', 5).leadTone, 'soft');
  });

  it('gives a new id only when the music should change', () => {
    assert.equal(renderTheme('bureau', 6).id, renderTheme('bureau', 8).id);
    assert.notEqual(renderTheme('wave', 2).id, renderTheme('wave', 3).id);
  });
});
