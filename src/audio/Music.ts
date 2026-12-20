import { MUSIC_BPM, type GameMode } from '../config';
import { randomSeed, Rng } from '../core/rng';
import type { MusicSource } from './AudioEngine';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * ambient: the menus – slow soft pads and a few chimes, no drums;
 * race: versus – fast and driving (pumping bass, four-on-the-floor kick, clap, arpeggios), still friendly;
 * cozy: co-op – warm and relaxed, like friends meeting up (swung strums, walking bass, brushes).
 */
export type MusicStyle = 'ambient' | 'race' | 'cozy';

interface Arrangement {
  /** One chord per bar (MIDI notes, around the 3rd-4th octave). */
  chords: number[][];
  /** Melody notes. */
  scale: number[];
  /** Share of the eighth notes that get a melody note: on the beat, off the beat. */
  density: [number, number];
  /** Off-beat eighths are delayed by this share of an eighth (0 = straight). */
  swing: number;
}

const ARRANGEMENTS: Record<MusicStyle, Arrangement> = {
  // Cmaj7 - Am7 - Fmaj7 - G6, a few high chimes over long pads
  ambient: {
    chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 52]],
    scale: [72, 74, 76, 79, 81, 84, 86, 88],
    density: [0.28, 0],
    swing: 0,
  },
  // Am - F - C - G, minor pentatonic lead: a chase
  race: {
    chords: [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]],
    scale: [69, 72, 74, 76, 79, 81, 84, 86],
    density: [0.85, 0.55],
    swing: 0,
  },
  // Cmaj7 - Am7 - Dm7 - G7 with a gentle swing
  cozy: {
    chords: [[48, 52, 55, 59], [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]],
    scale: [67, 69, 72, 74, 76, 79, 81, 84],
    density: [0.65, 0.3],
    swing: 0.32,
  },
};

const STEPS_PER_BAR = 8;
const PHRASE_BARS = 8;
const LOOKAHEAD = 0.25; // s of notes scheduled ahead
const TICK_MS = 60;
const SWITCH_DIP = 0.25; // music volume during the short dip when the style changes

/**
 * Generative background music in three styles over the same engine: pads, bass, drums and a melody
 * with an echo. A new melody phrase is made every few repeats, so it doesn't get boring.
 */
export class Music implements MusicSource {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private echo!: DelayNode;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private phrase: (number | null)[] = [];
  private phraseRepeats = 0;
  private rng = new Rng(randomSeed());
  private style: MusicStyle = 'ambient';
  private noise: AudioBuffer | null = null;

  /** Switches the arrangement with a short volume dip; the new style starts with a fresh phrase. */
  setStyle(style: MusicStyle): void {
    if (style === this.style) return;
    this.style = style;
    this.phrase = this.makePhrase();
    this.phraseRepeats = 0;
    const ctx = this.ctx;
    if (!ctx || this.timer === null) return;
    this.step = 0;
    const t = ctx.currentTime;
    this.echo.delayTime.setValueAtTime(this.beat * 0.75, t);
    const g = this.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.exponentialRampToValueAtTime(SWITCH_DIP, t + 0.25);
    g.exponentialRampToValueAtTime(1, t + 1.4);
  }

  private get arr(): Arrangement {
    return ARRANGEMENTS[this.style];
  }

  /** Seconds per beat in the current style. */
  private get beat(): number {
    return 60 / MUSIC_BPM[this.style];
  }

  start(ctx: AudioContext, out: AudioNode): void {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2); // fade in
    this.out.connect(out);
    // soft feedback echo for the melody
    this.echo = ctx.createDelay(2);
    this.echo.delayTime.value = this.beat * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(wet).connect(this.out);

    // short white noise for the hi-hat, clap and brushes
    this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.phrase = this.makePhrase();
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    if (!this.ctx) return;
    const out = this.out;
    const t = this.ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    window.setTimeout(() => out.disconnect(), 1000);
  }

  /** Melody for a whole phrase: a random walk on the scale with rests (busier in the race). */
  private makePhrase(): (number | null)[] {
    const { scale, density } = this.arr;
    const notes: (number | null)[] = [];
    let idx = 3;
    for (let i = 0; i < PHRASE_BARS * STEPS_PER_BAR; i++) {
      const keep = density[i % 2];
      const lastOfBar = i % STEPS_PER_BAR === STEPS_PER_BAR - 1;
      if ((lastOfBar && this.style !== 'race') || this.rng.next() >= keep) {
        notes.push(null);
        continue;
      }
      idx = Math.max(0, Math.min(scale.length - 1, idx + this.rng.pick([-2, -1, -1, 0, 1, 1, 2])));
      notes.push(scale[idx]);
    }
    return notes;
  }

  private schedule(): void {
    const ctx = this.ctx!;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const eighth = this.beat / 2;
      const swingDelay = this.step % 2 === 1 ? this.arr.swing * eighth : 0;
      this.playStep(this.step, this.nextTime + swingDelay, eighth);
      this.nextTime += eighth;
      this.step++;
      if (this.step >= PHRASE_BARS * STEPS_PER_BAR) {
        this.step = 0;
        if (++this.phraseRepeats >= 2) {
          this.phraseRepeats = 0;
          this.phrase = this.makePhrase();
        }
      }
    }
  }

  private playStep(step: number, t: number, eighth: number): void {
    const { chords } = this.arr;
    const bar = Math.floor(step / STEPS_PER_BAR) % chords.length;
    const inBar = step % STEPS_PER_BAR;
    const chord = chords[bar];
    const root = chord[0];
    const m = this.phrase[step];

    switch (this.style) {
      case 'ambient':
        // long pad swelling over two bars, a deep soft bass, chimes with a long echo
        // (pads overlap a little, so the sound never drops out)
        if (inBar === 0) {
          for (const n of chord) this.pad(midi(n + 12), t, eighth * 9.5, 0.05);
          this.pad(midi(root - 12), t, eighth * 9.5, 0.14);
        }
        if (m !== null) this.note(midi(m), t, eighth * 5, 'sine', 0.08, 0.02, true);
        return;

      case 'race':
        // pumping eighth-note bass (octave jumps), kick on every beat, clap on 2 and 4, hats on the off-beats
        this.note(midi(root - 12 + (inBar % 2 ? 12 : 0)), t, eighth * 0.9, 'triangle', 0.17, 0.005);
        if (inBar % 2 === 0) this.kick(t, 0.17);
        if (inBar === 2 || inBar === 6) this.clap(t);
        if (inBar % 2 === 1) this.hat(t, 0.03);
        // short stabs of the chord, and a quick arpeggio rising through it
        if (inBar === 0 || inBar === 3 || inBar === 6) for (const n of chord) this.note(midi(n + 12), t, eighth * 0.8, 'square', 0.012, 0.005);
        this.note(midi(chord[inBar % chord.length] + 24), t, eighth * 0.5, 'triangle', 0.03, 0.004);
        if (m !== null) this.note(midi(m), t, eighth * 1.3, 'square', 0.03, 0.006, true);
        return;

      case 'cozy': {
        // a soft strum on beats 1 and 3 (notes a hair apart), walking bass, brushes
        if (inBar === 0 || inBar === 4) chord.forEach((n, i) => this.note(midi(n + 12), t + i * 0.022, eighth * 3, 'triangle', 0.05, 0.008));
        if (inBar === 3 || inBar === 7) chord.slice(1).forEach((n, i) => this.note(midi(n + 12), t + i * 0.018, eighth * 1.2, 'triangle', 0.03, 0.006));
        const walk = [root - 12, chord[1] - 12, chord[2] - 12, chord[1] - 12];
        if (inBar % 2 === 0) this.note(midi(walk[inBar / 2]), t, eighth * 1.7, 'sine', 0.2, 0.015);
        if (inBar % 2 === 1) this.brush(t);
        if (m !== null) this.note(midi(m), t, eighth * 2.2, 'sine', 0.12, 0.01, true);
        return;
      }
    }
  }

  /** Soft sustained note: slow swell, held, then a slow linear fade (pads in the ambient). */
  private pad(freq: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.setValueAtTime(vol, t + dur * 0.65);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Round kick: a sine dropping in pitch. */
  private kick(t: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /** Filtered noise burst. */
  private noiseHit(t: number, type: BiquadFilterType, freq: number, vol: number, length: number): void {
    if (!this.noise) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(f).connect(g).connect(this.out);
    src.start(t);
    src.stop(t + length + 0.02);
  }

  /** Quiet closed hi-hat. */
  private hat(t: number, vol: number): void {
    this.noiseHit(t, 'highpass', 7000, vol, 0.045);
  }

  /** Soft clap on the back beat. */
  private clap(t: number): void {
    this.noiseHit(t, 'bandpass', 1500, 0.09, 0.12);
  }

  /** Brushes on a snare: a soft, longer swish. */
  private brush(t: number): void {
    this.noiseHit(t, 'bandpass', 3500, 0.025, 0.16);
  }

  private note(freq: number, t: number, dur: number, type: OscillatorType, vol: number, attack: number, echo = false): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.out);
    if (echo) g.connect(this.echo);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

/** The one background music instance (handed to the audio engine in main.ts). */
export const backgroundMusic = new Music();

const MODE_MUSIC: Record<GameMode, MusicStyle> = { versus: 'race', coop: 'cozy' };

/** Music of a match in the given mode. */
export function setMusicForMode(mode: GameMode): void {
  backgroundMusic.setStyle(MODE_MUSIC[mode]);
}

/** Calm ambient for the menus. */
export function setMenuMusic(): void {
  backgroundMusic.setStyle('ambient');
}
