import { MUSIC_BPM, MUSIC_LIVELY_TEMPO, type GameMode } from '../config';
import { randomSeed, Rng } from '../core/rng';
import type { MusicSource } from './AudioEngine';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// C major, progression I - vi - IV - V, one bar each (8 eighth notes per bar).
const CHORDS = [
  [48, 52, 55], // C
  [45, 48, 52], // Am
  [41, 45, 48], // F
  [43, 47, 50], // G
];
// C major pentatonic around the 5th octave: always sounds gentle over these chords.
const SCALE = [67, 69, 72, 74, 76, 79, 81, 84];
const STEPS_PER_BAR = 8;
const PHRASE_BARS = 8;
const LOOKAHEAD = 0.25; // s of notes scheduled ahead
const TICK_MS = 60;

/** calm: pad, slow bass and a sparse melody (co-op); lively: a bit faster, soft drums, moving bass (versus). */
export type MusicStyle = 'calm' | 'lively';

/**
 * Calm generative background music: a soft pad, a walking bass and a pentatonic melody with an echo.
 * A new melody phrase is made every few repeats, so it doesn't get boring.
 */
export class Music implements MusicSource {
  private ctx!: AudioContext;
  private out!: GainNode;
  private echo!: DelayNode;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private phrase: (number | null)[] = [];
  private phraseRepeats = 0;
  private rng = new Rng(randomSeed());
  private style: MusicStyle = 'calm';
  private noise: AudioBuffer | null = null;

  /** Switches the arrangement; takes effect on the next notes (and the next melody phrase). */
  setStyle(style: MusicStyle): void {
    this.style = style;
  }

  private get lively(): boolean {
    return this.style === 'lively';
  }

  start(ctx: AudioContext, out: AudioNode): void {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2); // fade in
    this.out.connect(out);
    // soft feedback echo for the melody
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = (60 / MUSIC_BPM) * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(wet).connect(this.out);

    // short white noise for the soft hi-hat
    this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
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
    const out = this.out;
    const t = this.ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    window.setTimeout(() => out.disconnect(), 1000);
  }

  /** Melody for a whole phrase: a gentle random walk on the pentatonic scale with rests. */
  private makePhrase(): (number | null)[] {
    const notes: (number | null)[] = [];
    let idx = 3;
    for (let i = 0; i < PHRASE_BARS * STEPS_PER_BAR; i++) {
      const onBeat = i % 2 === 0;
      const lastOfBar = i % STEPS_PER_BAR === STEPS_PER_BAR - 1;
      const keep = this.lively ? (onBeat ? 0.8 : 0.4) : onBeat ? 0.7 : 0.25; // lively melodies are a bit busier
      if (lastOfBar || this.rng.next() > keep) {
        notes.push(null);
        continue;
      }
      idx = Math.max(0, Math.min(SCALE.length - 1, idx + this.rng.pick([-2, -1, -1, 0, 1, 1, 2])));
      notes.push(SCALE[idx]);
    }
    return notes;
  }

  private schedule(): void {
    const eighth = 60 / (MUSIC_BPM * (this.lively ? MUSIC_LIVELY_TEMPO : 1)) / 2;
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime, eighth);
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
    const bar = Math.floor(step / STEPS_PER_BAR) % CHORDS.length;
    const inBar = step % STEPS_PER_BAR;
    const chord = CHORDS[bar];
    if (inBar === 0) {
      for (const n of chord) this.note(midi(n + 12), t, eighth * 8, 'triangle', 0.05, 0.4); // pad
    }
    if (this.lively) {
      // bass walks on every beat: root, root, fifth, octave; soft kick on 1 and 3, a quiet hat on the off-beats
      const walk = [chord[0] - 12, chord[0] - 12, chord[2] - 12, chord[0]];
      if (inBar % 2 === 0) this.note(midi(walk[inBar / 2]), t, eighth * 1.6, 'triangle', 0.2, 0.01);
      if (inBar === 0 || inBar === 4) this.kick(t);
      if (inBar % 2 === 1) this.hat(t, inBar === 3 || inBar === 7 ? 0.035 : 0.022);
    } else {
      if (inBar === 0 || inBar === 4) this.note(midi(chord[0] - 12), t, eighth * 3.5, 'sine', 0.22, 0.02); // bass
      if (inBar === 6) this.note(midi(chord[2] - 12), t, eighth * 1.8, 'sine', 0.12, 0.02);
    }
    const m = this.phrase[step];
    if (m !== null) this.note(midi(m), t, eighth * 2.2, 'sine', 0.13, 0.01, true);
  }

  /** Soft, round kick: a sine dropping in pitch. */
  private kick(t: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /** Quiet closed hi-hat: a short burst of high-passed noise. */
  private hat(t: number, vol: number): void {
    if (!this.noise) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(hp).connect(g).connect(this.out);
    src.start(t);
    src.stop(t + 0.06);
  }

  private note(freq: number, t: number, dur: number, type: OscillatorType, vol: number, attack: number, echo = false): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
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

const MODE_MUSIC: Record<GameMode, MusicStyle> = { versus: 'lively', coop: 'calm' };

/** Each game mode has its own take on the music. */
export function setMusicForMode(mode: GameMode): void {
  backgroundMusic.setStyle(MODE_MUSIC[mode]);
}
