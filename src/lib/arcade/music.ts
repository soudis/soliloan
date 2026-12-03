/**
 * The Procrastinator's 8-bit soundtrack as data: one theme per game state, each built on a
 * public-domain socialist or workers' song, plus the pure functions that turn a theme into
 * timed note events. `chiptune.ts` plays those events through Web Audio.
 *
 * Melodies are written as `NOTE:BEATS` tokens (`C5:1.5`, `R:.5` for a rest, `|` as a bar line
 * for readability). Each theme names one bass root per bar; the bass line, arpeggio and drums
 * are generated from that, so the melody stays the only hand-transcribed part.
 */

import type { GameHud } from './engine';

export const THEME_NAMES = ['title', 'wave', 'boss', 'bureau', 'gameOver'] as const;
export type ThemeName = (typeof THEME_NAMES)[number];

export type Voice = 'lead' | 'bass' | 'arp' | 'kick' | 'snare' | 'hat';

/** `soft`: mellow and round, close to a flute; `brass`: bright, edgy and punchy. */
export type LeadTone = 'soft' | 'brass';

export interface MusicEvent {
  voice: Voice;
  /** Start, in beats from the beginning of the theme. */
  beat: number;
  /** Length in beats. */
  beats: number;
  /** Pitch in Hz; 0 for drums. */
  frequency: number;
}

export interface RenderedTheme {
  /** Changes whenever the music should restart (other theme, tempo or key). */
  id: string;
  theme: ThemeName;
  bpm: number;
  /** Semitones the theme is shifted by; the same theme in the same key can change tempo in place. */
  transpose: number;
  leadTone: LeadTone;
  lengthBeats: number;
  loop: boolean;
  events: MusicEvent[];
}

type BassStyle = 'march' | 'drive' | 'sustain';

interface ThemeDefinition {
  /** Song the melody comes from; all are in the public domain. */
  source: string;
  beatsPerBar: number;
  /** Bars line up with `roots`; a pickup is moved to the end of the loop. */
  melody: string;
  /** One bass root per bar, `R` for a bar without bass. */
  roots: string;
  bass: BassStyle;
  /** Fast root-fifth-octave arpeggio above the bass. */
  arp: boolean;
  /**
   * One drum bar in eighth notes: k kick, s snare, h hi-hat, . nothing. Several strings layer
   * on top of each other.
   */
  drums: string | string[];
  /** Octaves to lift the lead above the transcription, for a brighter 8-bit line. */
  leadOctave: number;
  leadTone: LeadTone;
  loop: boolean;
  tempo: (wave: number) => number;
  /** Semitones to shift the whole theme by. */
  transpose: (wave: number) => number;
}

const fixed = (value: number) => () => value;

// Melodies follow the engraved scores in the songs' Wikipedia articles, each cross-checked
// against a second, independent transcription.
const THEMES: Record<ThemeName, ThemeDefinition> = {
  title: {
    source: 'Die Arbeiter von Wien (Samuel Pokrass, 1920; verse twice, then the refrain)',
    beatsPerBar: 4,
    melody: `
      G4:1 G4:.75 G4:.25 G4:1 F#4:.75 E4:.25 | D#4:1 E4:.75 F#4:.25 E4:2 |
      E4:1 D4:.5 C4:.5 B3:1 E4:.5 F#4:.5 | G4:1 F#4:.75 F#4:.25 E4:2 |
      G4:1 G4:.75 G4:.25 G4:1 F#4:.75 E4:.25 | D#4:1 E4:.75 F#4:.25 E4:2 |
      E4:1 D4:.5 C4:.5 B3:1 E4:.5 F#4:.5 | G4:1 F#4:.75 F#4:.25 E4:.5 E4:.5 D#4:.5 E4:.5 |
      F#4:.75 F#4:.25 F#4:1.5 F#4:.5 E4:.5 F#4:.5 | G4:1 G4:1.5 G4:.5 F#4:.5 G4:.5 |
      A4:1 D4:1 D5:1.5 C5:.5 | B4:2.5 B4:.5 A4:.5 B4:.5 |
      C5:1 F#4:1.5 F#4:.5 G4:.5 A4:.5 | B4:1 E4:1.5 G4:.5 F#4:.5 E4:.5 |
      B4:1 A4:1 G4:1 F#4:1 | E4:3 R:1`,
    roots: 'E2 B2 A2 E2 | E2 B2 A2 E2 | B2 E2 D3 G2 | A2 E2 B2 E2',
    bass: 'march',
    arp: false,
    drums: 'k...s...',
    leadOctave: 0,
    leadTone: 'soft',
    loop: true,
    tempo: fixed(100),
    // Up a fourth to A minor, where the pulse lead sits comfortably.
    transpose: fixed(5),
  },
  wave: {
    source: "L'Internationale (Pierre De Geyter, 1888; verse and refrain)",
    beatsPerBar: 4,
    melody: `
      G4:1.5 F#4:.5 A4:.5 G4:.5 D4:.5 B3:.5 | E4:2 C4:1 E4:1 |
      A4:1.5 G4:.5 F#4:.5 E4:.5 D4:.5 C4:.5 | B3:2 R:1 D4:1 |
      G4:1.5 F#4:.5 A4:.5 G4:.5 D4:.5 B3:.5 | E4:2 C4:1 A4:.5 G4:.5 |
      F#4:1 A4:1 C5:1 F#4:1 | G4:2 R:1 B4:.5 A4:.5 |
      F#4:1.5 F#4:.5 E4:.5 F#4:.5 G4:.5 E4:.5 | F#4:2 D4:1 C#4:.5 D4:.5 |
      E4:1.5 E4:.5 A4:1.5 G4:.5 | F#4:2 R:1 A4:1 |
      A4:1.5 F#4:.5 D4:.5 D4:.5 C#4:.5 D4:.5 | B4:2 G4:.5 E4:.5 F#4:.5 G4:.5 |
      F#4:1 A4:1 G4:1 E4:1 | D4:2 R:1 B4:.75 A4:.25 |
      G4:2 D4:1.5 B3:.5 | E4:2 C4:1 A4:.75 G4:.25 | F#4:2 E4:1.5 D4:.5 | D4:2 R:1 D4:1 |
      B4:1.5 B4:.5 A4:1 D4:1 | G4:2 F#4:1.5 F#4:.5 | E4:1.5 D#4:.5 E4:1 A4:1 | A4:2 R:1 B4:.75 A4:.25 |
      G4:2 D4:1.5 B3:.5 | E4:2 C4:1 A4:.75 G4:.25 | F#4:2 E4:1.5 D4:.5 | B4:2 R:1 B4:1 |
      D5:1.5 D5:.5 C5:1 B4:1 | A4:1 B4:1 C5:1 R:.5 C5:.5 | B4:1.5 G4:.5 A4:1.5 F#4:.5 | G4:2 R:1 D4:1`,
    // Minor chords (A minor, E minor) where the melody allows, so it reads as an anthem rather
    // than a carol.
    roots: `
      G2 A2 D3 G2 | G2 A2 D3 G2 | D3 D3 A2 D3 | D3 E2 D3 D3 |
      G2 A2 D3 G2 | E2 E2 A2 D3 | G2 A2 D3 G2 | E2 A2 D3 G2`,
    // Driving octave bass and a rock backbeat instead of an oom-pah march.
    bass: 'drive',
    arp: true,
    drums: ['k...kk..', '..s...s.', '.h.h.h.h'],
    leadOctave: 0,
    // Brass, not soft: with the soft voice the major-key anthem sounded like a carol on a flute.
    leadTone: 'brass',
    loop: true,
    // Faster every wave until the speed stops being fun.
    tempo: (wave) => Math.min(168, 112 + (wave - 1) * 4),
    // A fourth above the written pitch (C major, E4–G5), then one semitone up after every
    // boss, at most a minor third more.
    transpose: (wave) => 5 + Math.min(3, Math.floor((wave - 1) / 5)),
  },
  boss: {
    source: 'Bella ciao (traditional)',
    beatsPerBar: 4,
    melody: `
      F4:.5 D4:2 A3:.5 D4:.5 E4:.5 | F4:.5 D4:2 A3:.5 D4:.5 E4:.5 |
      F4:1 E4:.5 D4:.5 F4:1 E4:.5 D4:.5 | A4:1 A4:1 A4:.5 A4:.5 G4:.5 A4:.5 |
      Bb4:.5 Bb4:2 Bb4:.5 A4:.5 G4:.5 | Bb4:.5 A4:2 A4:.5 G4:.5 F4:.5 |
      E4:1 A4:1 F4:1 E4:1 | D4:2 R:.5 A3:.5 D4:.5 E4:.5`,
    roots: 'D3 D3 D3 D3 | G2 D3 A2 D3',
    bass: 'drive',
    arp: true,
    drums: 'k.hsk.hs',
    leadOctave: 1,
    leadTone: 'soft',
    loop: true,
    tempo: (wave) => Math.min(176, 140 + wave * 2),
    transpose: fixed(0),
  },
  bureau: {
    source: 'Warszawianka 1905 (Wacław Święcicki)',
    beatsPerBar: 4,
    melody: `
      D5:1 D5:.75 C5:.25 Bb4:1 Bb4:.75 A4:.25 | G4:1 G4:.75 F#4:.25 G4:1 Bb4:1 |
      A4:1 D5:.75 Eb5:.25 D5:.5 C5:.5 Bb4:.5 A4:.5 | G4:.5 A4:.5 Bb4:.5 C5:.5 D5:2 |
      D5:1 D5:.75 C5:.25 G5:1 D5:.75 C5:.25 | Bb4:1 Bb4:.75 A4:.25 G4:1 Bb4:1 |
      A4:1 D5:.75 Eb5:.25 D5:.5 C5:.5 Bb4:.5 A4:.5 | G4:1 Bb4:.75 A4:.25 G4:1 F4:1 |
      Bb4:1 Bb4:.75 Bb4:.25 F4:1 Bb4:.75 Bb4:.25 | C5:1 C5:.75 C5:.25 F4:1 C5:1 |
      C5:1 C5:.75 C5:.25 F5:.5 Eb5:.5 D5:.5 C5:.5 | D5:1 D5:.75 D5:.25 D5:2 |
      D5:1 D5:.75 D5:.25 G5:1 D5:.5 C5:.5 | Bb4:1 Bb4:.75 A4:.25 G4:1 Bb4:1 |
      A4:1 D5:.75 Eb5:.25 D5:.5 C5:.5 Bb4:.5 A4:.5 | G4:1 Bb4:.75 A4:.25 G4:2`,
    roots: 'G2 G2 D3 G2 | G2 G2 D3 G2 | Bb2 F2 F2 D3 | G2 G2 D3 G2',
    bass: 'march',
    arp: true,
    drums: 'k.h.s.hh',
    leadOctave: 0,
    leadTone: 'soft',
    loop: true,
    tempo: fixed(126),
    transpose: fixed(0),
  },
  gameOver: {
    source: 'Brüder, zur Sonne, zur Freiheit (traditional; first phrase)',
    beatsPerBar: 4,
    // One bar of rest lets the game-over sound effect finish first.
    melody: `
      R:4 | G4:1 G4:.75 G4:.25 A4:1 G4:.75 F#4:.25 | G4:2 E4:2 |
      G4:1 G4:.75 G4:.25 A4:1 B4:.75 B4:.25 | C5:4`,
    roots: 'R C3 C3 G2 C3',
    bass: 'sustain',
    arp: false,
    drums: '........',
    leadOctave: 0,
    leadTone: 'soft',
    loop: false,
    tempo: fixed(100),
    transpose: fixed(0),
  },
};

const NOTE_OFFSETS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE_PATTERN = /^([A-G])(#|b)?(-?\d)$/;

function noteToMidi(note: string): number {
  const match = NOTE_PATTERN.exec(note);
  if (!match) throw new Error(`Not a note: ${note}`);
  const [, letter, accidental, octave] = match;
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return (Number(octave) + 1) * 12 + NOTE_OFFSETS[letter] + shift;
}

const midiToFrequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Frequency in Hz of a note in scientific pitch notation, e.g. `A4` → 440. */
export function noteToFrequency(note: string): number {
  return midiToFrequency(noteToMidi(note));
}

/** Reads `NOTE:BEATS` tokens; `R` is a rest and `|` a bar line. */
export function parseMelody(source: string): { note: string | null; beats: number }[] {
  return source
    .split(/\s+/)
    .filter((token) => token !== '' && token !== '|')
    .map((token) => {
      const [note, beats] = token.split(':');
      const duration = Number(beats);
      if (!beats || !Number.isFinite(duration) || duration <= 0) throw new Error(`Bad melody token: ${token}`);
      if (note !== 'R') noteToMidi(note);
      return { note: note === 'R' ? null : note, beats: duration };
    });
}

/** The theme for a game state, or `null` when the music should be silent (paused). */
export function themeForState({ status, boss }: Pick<GameHud, 'status' | 'wave' | 'boss'>): ThemeName | null {
  switch (status) {
    case 'idle':
      return 'title';
    case 'playing':
      return boss ? 'boss' : 'wave';
    case 'interlude':
      return 'bureau';
    case 'gameover':
      return 'gameOver';
    case 'paused':
      return null;
  }
}

function bassLine(style: BassStyle, root: number, bar: number, beatsPerBar: number): [number, number, number][] {
  const start = bar * beatsPerBar;
  switch (style) {
    case 'sustain':
      return [[start, beatsPerBar, root]];
    case 'march':
      // Root and fifth on alternate beats.
      return Array.from({ length: beatsPerBar }, (_, beat) => [start + beat, 1, beat % 2 === 0 ? root : root + 7]);
    case 'drive':
      // Eighth-note octaves.
      return Array.from({ length: beatsPerBar * 2 }, (_, step) => [start + step / 2, 0.5, step % 2 ? root + 12 : root]);
  }
}

const DRUMS: Record<string, Voice> = { k: 'kick', s: 'snare', h: 'hat' };

/** Turns a theme into note events for one pass, at the tempo and key for the given wave. */
export function renderTheme(theme: ThemeName, wave: number): RenderedTheme {
  const definition = THEMES[theme];
  const { beatsPerBar } = definition;
  const bpm = definition.tempo(wave);
  const shift = definition.transpose(wave);
  const roots = definition.roots.split(/\s+/).filter((token) => token !== '' && token !== '|');
  const lengthBeats = roots.length * beatsPerBar;
  const events: MusicEvent[] = [];

  // Each bar of the melody has to fill exactly one bar, so it stays in step with the bass.
  const bars = definition.melody.split('|').map(parseMelody);
  if (bars.length !== roots.length) {
    throw new Error(`${theme}: melody has ${bars.length} bars, roots have ${roots.length}`);
  }
  bars.forEach((notes, bar) => {
    let beat = bar * beatsPerBar;
    for (const { note, beats } of notes) {
      if (note) {
        const pitch = noteToMidi(note) + shift + definition.leadOctave * 12;
        events.push({ voice: 'lead', beat, beats, frequency: midiToFrequency(pitch) });
      }
      beat += beats;
    }
    if (Math.abs(beat - (bar + 1) * beatsPerBar) > 1e-9) {
      throw new Error(`${theme}: bar ${bar + 1} of the melody is ${beat - bar * beatsPerBar} beats long`);
    }
  });

  roots.forEach((rootNote, bar) => {
    if (rootNote === 'R') return;
    const root = noteToMidi(rootNote) + shift;
    for (const [start, beats, pitch] of bassLine(definition.bass, root, bar, beatsPerBar)) {
      events.push({ voice: 'bass', beat: start, beats, frequency: midiToFrequency(pitch) });
    }
    if (definition.arp) {
      const steps = [0, 7, 12, 19];
      for (let step = 0; step < beatsPerBar * 4; step++) {
        const pitch = root + 12 + steps[step % steps.length];
        events.push({
          voice: 'arp',
          beat: bar * beatsPerBar + step / 4,
          beats: 0.25,
          frequency: midiToFrequency(pitch),
        });
      }
    }
    for (const layer of [definition.drums].flat()) {
      [...layer].forEach((hit, step) => {
        const voice = DRUMS[hit];
        if (voice) events.push({ voice, beat: bar * beatsPerBar + step / 2, beats: 0.5, frequency: 0 });
      });
    }
  });

  events.sort((a, b) => a.beat - b.beat);
  return {
    id: `${theme}:${bpm}:${shift}`,
    theme,
    bpm,
    transpose: shift,
    leadTone: definition.leadTone,
    lengthBeats,
    loop: definition.loop,
    events,
  };
}
