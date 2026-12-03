/**
 * Plays a `RenderedTheme` from `music.ts` through Web Audio with 8-bit voices, smoothed for
 * long listening: a lead of two slightly detuned square waves through a closing low-pass with
 * delayed vibrato, a triangle bass, a soft square arpeggio and noise drums. A dotted-eighth
 * echo and a gentle low-pass on the whole mix take the edge off.
 *
 * Notes are scheduled a little ahead of `currentTime` from a timer (the usual Web Audio
 * look-ahead pattern), so a suspended `AudioContext` pauses the music where it stands and
 * resuming it carries on from the same note.
 */

import type { MusicEvent, RenderedTheme } from './music';

const LOOKAHEAD_SECONDS = 0.15;
const TICK_MS = 30;
const MUSIC_LEVEL = 0.55;
/** Cut-off of the low-pass over the whole mix, to tame the square waves' top end. */
const MIX_CUTOFF = 4200;
const ECHO_FEEDBACK = 0.28;
const ECHO_LEVEL = 0.2;

const VOICE_GAIN: Record<MusicEvent['voice'], number> = {
  lead: 0.11,
  bass: 0.28,
  arp: 0.03,
  kick: 0.4,
  snare: 0.13,
  hat: 0.035,
};

interface Playback {
  theme: RenderedTheme;
  /** Dry signal of this theme; fading it ends the theme without clicks. */
  bus: GainNode;
  nodes: AudioNode[];
  /** Context time of beat 0 of the current pass. */
  passStart: number;
  cursor: number;
  finished: boolean;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Notes on the beat a touch louder than the ones between, so the line breathes. */
function accent(beat: number): number {
  if (beat % 2 === 0) return 1;
  if (beat % 1 === 0) return 0.9;
  return 0.78;
}

export class ChiptunePlayer {
  private readonly noise: AudioBuffer;
  private readonly mix: BiquadFilterNode;
  private playback: Playback | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: AudioContext,
    output: AudioNode,
  ) {
    this.noise = noiseBuffer(ctx);
    this.mix = ctx.createBiquadFilter();
    this.mix.type = 'lowpass';
    this.mix.frequency.value = MIX_CUTOFF;
    this.mix.Q.value = 0.5;
    this.mix.connect(output);
  }

  /** Starts a theme from the top, unless it is already the one playing. */
  play(theme: RenderedTheme): void {
    if (this.playback?.theme.id === theme.id) return;
    this.stop();
    const { ctx } = this;

    const bus = ctx.createGain();
    bus.gain.value = MUSIC_LEVEL;
    bus.connect(this.mix);

    // Dotted-eighth echo in time with the theme.
    const echo = ctx.createDelay(2);
    echo.delayTime.value = (60 / theme.bpm) * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = ECHO_FEEDBACK;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 2200;
    const echoLevel = ctx.createGain();
    echoLevel.gain.value = ECHO_LEVEL;
    bus.connect(echo);
    echo.connect(echoTone).connect(feedback).connect(echo);
    echoTone.connect(echoLevel).connect(this.mix);

    this.playback = {
      theme,
      bus,
      nodes: [bus, echo, feedback, echoTone, echoLevel],
      passStart: ctx.currentTime + 0.05,
      cursor: 0,
      finished: false,
    };
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const playback = this.playback;
    this.playback = null;
    if (!playback) return;
    // Fade instead of cutting notes that are already scheduled; the echo tail dies out.
    playback.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    setTimeout(() => {
      for (const node of playback.nodes) node.disconnect();
    }, 1500);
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
    const level = VOICE_GAIN[event.voice] * accent(event.beat);
    switch (event.voice) {
      case 'lead':
        this.lead(bus, at, length * 0.95, event.frequency, level);
        break;
      case 'bass':
        this.tone(bus, at, length * 0.85, event.frequency, level, 'triangle', 0.008, 0.05);
        break;
      case 'arp':
        this.tone(bus, at, length * 0.6, event.frequency, level, 'square', 0.004, 0.03);
        break;
      case 'kick': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, at);
        osc.frequency.exponentialRampToValueAtTime(40, at + 0.12);
        gain.gain.setValueAtTime(level, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        osc.connect(gain).connect(bus);
        osc.start(at);
        osc.stop(at + 0.18);
        break;
      }
      case 'snare':
        this.hit(bus, at, 0.14, level, 'bandpass', 1600);
        break;
      case 'hat':
        this.hit(bus, at, 0.03, level, 'highpass', 8000);
        break;
    }
  }

  /**
   * Two square waves a few cents apart (a soft chorus), through a low-pass that closes after
   * the attack, with vibrato fading in on longer notes.
   */
  private lead(bus: GainNode, at: number, length: number, frequency: number, level: number): void {
    const { ctx } = this;
    const end = at + length;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(frequency * 6, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(600, frequency * 2.5), at + Math.min(0.25, length));

    const gain = ctx.createGain();
    const release = Math.min(0.08, length / 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.012);
    gain.gain.setTargetAtTime(level * 0.75, at + 0.012, 0.15);
    gain.gain.setTargetAtTime(0, end - release, release / 3);

    const vibratoDelay = 0.18;
    let vibrato: OscillatorNode | null = null;
    let depth: GainNode | null = null;
    if (length > vibratoDelay + 0.1) {
      vibrato = ctx.createOscillator();
      vibrato.frequency.value = 5.5;
      depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(frequency * 0.006, at + vibratoDelay + 0.15);
      vibrato.connect(depth);
      vibrato.start(at);
      vibrato.stop(end + 0.1);
    }

    for (const detune of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(frequency, at);
      osc.detune.value = detune;
      if (depth) depth.connect(osc.frequency);
      osc.connect(filter);
      osc.start(at);
      osc.stop(end + 0.1);
    }
    filter.connect(gain).connect(bus);
  }

  private tone(
    bus: GainNode,
    at: number,
    length: number,
    frequency: number,
    level: number,
    type: OscillatorType,
    attack: number,
    releaseMax: number,
  ): void {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    const release = Math.min(releaseMax, length / 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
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
