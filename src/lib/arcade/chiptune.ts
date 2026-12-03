/**
 * Plays a `RenderedTheme` from `music.ts` through Web Audio with 8-bit voices: a 25 % pulse
 * lead, a triangle bass, a thin square arpeggio and noise drums.
 *
 * Notes are scheduled a little ahead of `currentTime` from a timer (the usual Web Audio
 * look-ahead pattern), so a suspended `AudioContext` pauses the music where it stands and
 * resuming it carries on from the same note.
 */

import type { MusicEvent, RenderedTheme } from './music';

const LOOKAHEAD_SECONDS = 0.15;
const TICK_MS = 30;
const MUSIC_LEVEL = 0.55;

const VOICE_GAIN: Record<MusicEvent['voice'], number> = {
  lead: 0.16,
  bass: 0.26,
  arp: 0.045,
  kick: 0.4,
  snare: 0.16,
  hat: 0.06,
};

interface Playback {
  theme: RenderedTheme;
  bus: GainNode;
  /** Context time of beat 0 of the current pass. */
  passStart: number;
  cursor: number;
  finished: boolean;
}

function pulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const harmonics = 32;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n++) {
    real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export class ChiptunePlayer {
  private readonly pulse: PeriodicWave;
  private readonly noise: AudioBuffer;
  private playback: Playback | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: AudioContext,
    private readonly output: AudioNode,
  ) {
    this.pulse = pulseWave(ctx, 0.25);
    this.noise = noiseBuffer(ctx);
  }

  /** Starts a theme from the top, unless it is already the one playing. */
  play(theme: RenderedTheme): void {
    if (this.playback?.theme.id === theme.id) return;
    this.stop();
    const bus = this.ctx.createGain();
    bus.gain.value = MUSIC_LEVEL;
    bus.connect(this.output);
    this.playback = { theme, bus, passStart: this.ctx.currentTime + 0.05, cursor: 0, finished: false };
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const playback = this.playback;
    this.playback = null;
    if (!playback) return;
    // Fade instead of cutting notes that are already scheduled, then let them go.
    const now = this.ctx.currentTime;
    playback.bus.gain.setTargetAtTime(0, now, 0.03);
    setTimeout(() => playback.bus.disconnect(), 400);
  }

  private schedule(): void {
    const playback = this.playback;
    if (!playback || playback.finished) return;
    const { theme } = playback;
    const secondsPerBeat = 60 / theme.bpm;
    const horizon = this.ctx.currentTime + LOOKAHEAD_SECONDS;

    while (true) {
      if (playback.cursor >= theme.events.length) {
        if (!theme.loop) {
          playback.finished = true;
          if (this.timer) clearInterval(this.timer);
          this.timer = null;
          return;
        }
        playback.passStart += theme.lengthBeats * secondsPerBeat;
        playback.cursor = 0;
      }
      const event = theme.events[playback.cursor];
      const at = playback.passStart + event.beat * secondsPerBeat;
      if (at > horizon) return;
      // Skip notes that a throttled timer (background tab) already missed.
      if (at >= this.ctx.currentTime - 0.02) this.voice(event, at, event.beats * secondsPerBeat, playback.bus);
      playback.cursor++;
    }
  }

  private voice(event: MusicEvent, at: number, length: number, bus: GainNode): void {
    const level = VOICE_GAIN[event.voice];
    switch (event.voice) {
      case 'lead':
        this.tone(bus, at, length * 0.9, event.frequency, level, (osc) => osc.setPeriodicWave(this.pulse));
        break;
      case 'bass':
        this.tone(bus, at, length * 0.85, event.frequency, level, (osc) => {
          osc.type = 'triangle';
        });
        break;
      case 'arp':
        this.tone(bus, at, length * 0.7, event.frequency, level, (osc) => {
          osc.type = 'square';
        });
        break;
      case 'kick': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, at);
        osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
        gain.gain.setValueAtTime(level, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
        osc.connect(gain).connect(bus);
        osc.start(at);
        osc.stop(at + 0.16);
        break;
      }
      case 'snare':
        this.hit(bus, at, 0.12, level, 'bandpass', 1800);
        break;
      case 'hat':
        this.hit(bus, at, 0.035, level, 'highpass', 7000);
        break;
    }
  }

  private tone(
    bus: GainNode,
    at: number,
    length: number,
    frequency: number,
    level: number,
    shape: (osc: OscillatorNode) => void,
  ): void {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    shape(osc);
    osc.frequency.setValueAtTime(frequency, at);
    const release = Math.min(0.04, length / 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.005);
    gain.gain.setValueAtTime(level, at + length - release);
    gain.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + length + 0.01);
  }

  private hit(bus: GainNode, at: number, length: number, level: number, type: BiquadFilterType, cutoff: number): void {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(bus);
    source.start(at, Math.random() * 0.5, length + 0.02);
  }
}
