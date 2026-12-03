/**
 * Plays a `RenderedTheme` from `music.ts` through Web Audio with 8-bit voices, smoothed for
 * long listening: a lead of two slightly detuned square waves through a closing low-pass with
 * delayed vibrato, a triangle bass, a soft square arpeggio and noise drums, plus a
 * dotted-eighth echo.
 *
 * Notes are scheduled a little ahead of `currentTime` from a timer (the usual Web Audio
 * look-ahead pattern), so a suspended `AudioContext` pauses the music where it stands and
 * resuming it carries on from the same note.
 *
 * A theme change waits for the next beat of the playing theme. There the old theme keeps
 * playing for a moment while its filter closes and it fades out, and the new one fades in
 * with its filter opening. A short noise riser leads into that beat and a crash marks it.
 */

import type { LeadTone, MusicEvent, RenderedTheme } from './music';

const LOOKAHEAD_SECONDS = 0.15;
const TICK_MS = 30;
const MUSIC_LEVEL = 0.55;
/** Cut-off of each theme's low-pass when fully open. */
const OPEN_CUTOFF = 7000;
const CROSSFADE_SECONDS = 0.6;
const FADE_IN_SECONDS = 0.35;
/** How long a faded-out theme's echo may ring before its nodes are released. */
const TAIL_SECONDS = 1.5;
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
  /** Level of this theme; fading it ends the theme without clicks. */
  bus: GainNode;
  /** This theme's low-pass, swept during a crossfade. */
  tone: BiquadFilterNode;
  echo: DelayNode;
  nodes: AudioNode[];
  /** Context time of beat 0 of the current pass. */
  passStart: number;
  cursor: number;
  /** No notes start at or after this time. */
  until: number;
}

/** The first beat of a theme's grid at or after `time`. */
export function nextBeatAfter(passStart: number, bpm: number, time: number): number {
  if (time <= passStart) return passStart;
  const secondsPerBeat = 60 / bpm;
  return passStart + Math.ceil((time - passStart) / secondsPerBeat - 1e-9) * secondsPerBeat;
}

/** Where a pass has to start so that the beat playing at `at` stays there at the new tempo. */
export function retimePass(passStart: number, oldBpm: number, newBpm: number, at: number): number {
  const beat = (at - passStart) / (60 / oldBpm);
  return at - beat * (60 / newBpm);
}

/** A pulse wave of the given duty cycle, the classic 8-bit lead. */
function pulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const harmonics = 32;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  return ctx.createPeriodicWave(real, imag);
}

/** A gentle tanh saturation curve, for a bit of grit. */
function saturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / Math.tanh(drive);
  }
  return curve;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Freezes a parameter at whatever value its automation reaches at `at`. */
function holdAt(param: AudioParam, at: number): void {
  if (typeof param.cancelAndHoldAtTime === 'function') {
    param.cancelAndHoldAtTime(at);
  } else {
    // Firefox: the current value is close enough, since `at` is at most a beat away.
    const value = param.value;
    param.cancelScheduledValues(at);
    param.setValueAtTime(value, at);
  }
}

/** Notes on the beat a touch louder than the ones between, so the line breathes. */
function accent(beat: number): number {
  if (beat % 2 === 0) return 1;
  if (beat % 1 === 0) return 0.9;
  return 0.78;
}

export class ChiptunePlayer {
  private readonly noise: AudioBuffer;
  private readonly pulse: PeriodicWave;
  private readonly grit: Float32Array<ArrayBuffer>;
  private current: Playback | null = null;
  private playbacks: Playback[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: AudioContext,
    private readonly output: AudioNode,
  ) {
    this.noise = noiseBuffer(ctx);
    this.pulse = pulseWave(ctx, 0.25);
    this.grit = saturationCurve(2.5);
  }

  /** Switches to a theme on the next beat, unless it is already the one playing. */
  play(theme: RenderedTheme): void {
    const previous = this.current;
    if (previous?.theme.id === theme.id) return;
    const now = this.ctx.currentTime;

    // Same theme in the same key, only faster or slower (the next wave): carry on in place.
    if (
      previous &&
      previous.until === Number.POSITIVE_INFINITY &&
      previous.theme.theme === theme.theme &&
      previous.theme.transpose === theme.transpose
    ) {
      this.retempo(previous, theme, now);
      return;
    }

    let startAt = now + 0.05;
    if (previous && previous.until > now + LOOKAHEAD_SECONDS) {
      startAt = nextBeatAfter(previous.passStart, previous.theme.bpm, now + LOOKAHEAD_SECONDS);
      this.fadeOut(previous, startAt, CROSSFADE_SECONDS);
      this.transition(now, startAt);
    } else if (previous) {
      this.fadeOut(previous, now, 0.1);
    }

    const playback = this.createPlayback(theme, startAt);
    this.current = playback;
    this.playbacks.push(playback);
    if (!this.timer) this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop(): void {
    const now = this.ctx.currentTime;
    for (const playback of this.playbacks) this.fadeOut(playback, now, 0.1);
    this.current = null;
  }

  /** Silences everything at once and releases the timer; for when the context closes. */
  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const playback of this.playbacks) {
      for (const node of playback.nodes) node.disconnect();
    }
    this.playbacks = [];
    this.current = null;
  }

  private createPlayback(theme: RenderedTheme, startAt: number): Playback {
    const { ctx } = this;

    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    tone.frequency.setValueAtTime(900, startAt);
    tone.frequency.exponentialRampToValueAtTime(OPEN_CUTOFF, startAt + FADE_IN_SECONDS * 1.5);
    tone.connect(this.output);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, startAt);
    bus.gain.linearRampToValueAtTime(MUSIC_LEVEL, startAt + FADE_IN_SECONDS);
    bus.connect(tone);

    // Dotted-eighth echo in time with the theme.
    const echo = ctx.createDelay(2);
    echo.delayTime.value = (60 / theme.bpm) * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = ECHO_FEEDBACK;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 3000;
    const echoLevel = ctx.createGain();
    echoLevel.gain.value = ECHO_LEVEL;
    bus.connect(echo);
    echo.connect(echoTone).connect(feedback).connect(echo);
    echoTone.connect(echoLevel).connect(tone);

    return {
      theme,
      bus,
      tone,
      echo,
      nodes: [bus, tone, echo, feedback, echoTone, echoLevel],
      passStart: startAt,
      cursor: 0,
      until: Number.POSITIVE_INFINITY,
    };
  }

  /** Changes tempo on the next beat without losing the place in the theme. */
  private retempo(playback: Playback, theme: RenderedTheme, now: number): void {
    const at = nextBeatAfter(playback.passStart, playback.theme.bpm, now + LOOKAHEAD_SECONDS);
    // Everything before the change still plays at the old tempo.
    this.scheduleUntil(playback, at, now);
    playback.passStart = retimePass(playback.passStart, playback.theme.bpm, theme.bpm, at);
    playback.theme = theme;
    playback.echo.delayTime.setValueAtTime((60 / theme.bpm) * 0.75, at);
  }

  /** Lets a theme play on until `at + seconds` while its filter closes and it fades out. */
  private fadeOut(playback: Playback, at: number, seconds: number): void {
    const end = at + seconds;
    if (playback.until <= end) return;
    playback.until = end;
    holdAt(playback.bus.gain, at);
    playback.bus.gain.linearRampToValueAtTime(0, end);
    holdAt(playback.tone.frequency, at);
    playback.tone.frequency.exponentialRampToValueAtTime(350, end);
  }

  /** A noise riser up to the switch and a soft crash on it. */
  private transition(now: number, at: number): void {
    const { ctx } = this;
    const riseFrom = Math.max(now + 0.02, at - 0.6);
    if (at - riseFrom > 0.12) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2;
      filter.frequency.setValueAtTime(500, riseFrom);
      filter.frequency.exponentialRampToValueAtTime(6000, at);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, riseFrom);
      gain.gain.exponentialRampToValueAtTime(0.05, at);
      gain.gain.linearRampToValueAtTime(0, at + 0.03);
      this.noiseHit(riseFrom, at - riseFrom + 0.05, [filter, gain]);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 4500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    this.noiseHit(at, 0.95, [filter, gain]);
  }

  private noiseHit(at: number, length: number, chain: AudioNode[]): void {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    let node: AudioNode = source;
    for (const next of chain) node = node.connect(next);
    node.connect(this.output);
    source.start(at, Math.random() * 0.5, length);
  }

  private schedule(): void {
    const now = this.ctx.currentTime;
    const horizon = now + LOOKAHEAD_SECONDS;

    for (const playback of this.playbacks) this.scheduleUntil(playback, horizon, now);

    // Release themes whose fade and echo have died away.
    this.playbacks = this.playbacks.filter((playback) => {
      if (now < playback.until + TAIL_SECONDS) return true;
      for (const node of playback.nodes) node.disconnect();
      return false;
    });
    if (this.playbacks.length === 0 && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Schedules the playback's notes that start before `horizon`. */
  private scheduleUntil(playback: Playback, horizon: number, now: number): void {
    while (true) {
      const { theme } = playback;
      const secondsPerBeat = 60 / theme.bpm;
      if (playback.cursor >= theme.events.length) {
        if (!theme.loop) {
          playback.until = Math.min(playback.until, playback.passStart + theme.lengthBeats * secondsPerBeat);
          return;
        }
        playback.passStart += theme.lengthBeats * secondsPerBeat;
        playback.cursor = 0;
      }
      const event = theme.events[playback.cursor];
      const at = playback.passStart + event.beat * secondsPerBeat;
      if (at >= horizon || at >= playback.until) return;
      // Skip notes that a throttled timer (background tab) already missed.
      if (at >= now - 0.02) this.voice(event, at, event.beats * secondsPerBeat, playback.bus, theme.leadTone);
      playback.cursor++;
    }
  }

  private voice(event: MusicEvent, at: number, length: number, bus: GainNode, leadTone: LeadTone): void {
    const level = VOICE_GAIN[event.voice] * accent(event.beat);
    switch (event.voice) {
      case 'lead':
        if (leadTone === 'brass') this.brass(bus, at, length * 0.92, event.frequency, level);
        else this.lead(bus, at, length * 0.95, event.frequency, level);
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
   * A 25 % pulse with a detuned saw on top, scooping up into the note through a filter that
   * opens on the attack, lightly saturated and without vibrato: bright and punchy like an
   * 8-bit trumpet rather than a flute.
   */
  private brass(bus: GainNode, at: number, length: number, frequency: number, level: number): void {
    const { ctx } = this;
    const end = at + length;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(frequency * 2, at);
    filter.frequency.exponentialRampToValueAtTime(frequency * 10, at + 0.05);
    filter.frequency.setTargetAtTime(frequency * 6, at + 0.05, 0.12);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.grit;
    shaper.oversample = '2x';

    const gain = ctx.createGain();
    const release = Math.min(0.05, length / 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.008);
    gain.gain.setTargetAtTime(level * 0.85, at + 0.008, 0.1);
    gain.gain.setTargetAtTime(0, end - release, release / 3);

    const voices: [(osc: OscillatorNode) => void, number, number][] = [
      [(osc) => osc.setPeriodicWave(this.pulse), 0, 0.7],
      [(osc) => (osc.type = 'sawtooth'), 8, 0.35],
    ];
    for (const [shape, detune, mix] of voices) {
      const osc = ctx.createOscillator();
      shape(osc);
      osc.detune.value = detune;
      // A quick scoop up into the pitch, like a lip slur.
      osc.frequency.setValueAtTime(frequency * 0.97, at);
      osc.frequency.exponentialRampToValueAtTime(frequency, at + 0.03);
      const oscLevel = ctx.createGain();
      oscLevel.gain.value = mix;
      osc.connect(oscLevel).connect(filter);
      osc.start(at);
      osc.stop(end + 0.1);
    }
    filter.connect(shaper).connect(gain).connect(bus);
  }

  /**
   * Two square waves a few cents apart (a soft chorus), through a low-pass that settles after
   * the attack, with vibrato fading in on longer notes.
   */
  private lead(bus: GainNode, at: number, length: number, frequency: number, level: number): void {
    const { ctx } = this;
    const end = at + length;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(frequency * 9, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(1000, frequency * 4.5), at + Math.min(0.25, length));

    const gain = ctx.createGain();
    const release = Math.min(0.08, length / 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.01);
    gain.gain.setTargetAtTime(level * 0.8, at + 0.01, 0.15);
    gain.gain.setTargetAtTime(0, end - release, release / 3);

    // Vibrato only on held notes, and subtle: a wide one sounds like a music box carol.
    const vibratoDelay = 0.22;
    let depth: GainNode | null = null;
    if (length > 0.4) {
      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 5.5;
      depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(frequency * 0.0035, at + vibratoDelay + 0.15);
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
