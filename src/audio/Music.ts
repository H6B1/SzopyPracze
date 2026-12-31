import type { GameMode } from '../config';
import type { MusicSource } from './AudioEngine';
import { LIGHT_RAIN, PICNIC_WALTZ, SLEIGH_RACE, SNOWSTORM, SUMMER_DAY, type Piece, type VoiceName } from './scores';

/** The music of a part of the game: pieces played one after another, over and over. */
export type MusicStyle = 'menu' | GameMode;

const PLAYLISTS: Record<MusicStyle, Piece[]> = {
  menu: [LIGHT_RAIN],
  versus: [SNOWSTORM, SLEIGH_RACE],
  coop: [SUMMER_DAY, PICNIC_WALTZ],
};

const LOOKAHEAD = 0.4; // s of notes scheduled ahead
const TICK_MS = 60;
const FADE_IN = 1.5; // s
const FADE_OUT = 1;
const PIECE_GAP = 1.5; // s of rest between two pieces: the last chord rings out
const REVERB_TIME = 2.6; // s the hall rings
const REVERB_WET = 0.42;

/** Sound of an instrument. All of them swell in and let go softly, so notes flow into each other. */
interface Voice {
  harmonics: number[]; // loudness of the overtones, from the fundamental up
  attack: number; // s
  release: number;
  volume: number;
  detune: number; // cents between the two players of the voice (0: one player)
  vibrato: number; // cents
  ring?: number; // s a note rings and dies away, however long it is written (otherwise it is held for its length)
}
const VOICES: Record<VoiceName | 'cello' | 'pad' | 'flow', Voice> = {
  strings: { harmonics: [1, 0.42, 0.24, 0.12, 0.07, 0.04], attack: 0.11, release: 0.3, volume: 0.11, detune: 7, vibrato: 9 },
  flute: { harmonics: [1, 0.16, 0.07, 0.02], attack: 0.08, release: 0.25, volume: 0.15, detune: 0, vibrato: 8 },
  drop: { harmonics: [1, 0.14, 0.04], attack: 0.04, release: 0, volume: 0.3, detune: 0, vibrato: 0, ring: 4 },
  cello: { harmonics: [1, 0.5, 0.22, 0.1], attack: 0.16, release: 0.45, volume: 0.15, detune: 5, vibrato: 0 },
  pad: { harmonics: [1, 0.3, 0.12, 0.04], attack: 0.5, release: 0.9, volume: 0.032, detune: 9, vibrato: 0 },
  flow: { harmonics: [1, 0.25, 0.06], attack: 0.09, release: 0.45, volume: 0.045, detune: 0, vibrato: 0 },
};
const VIBRATO_HZ = 5.2;
const VIBRATO_AFTER = 0.35; // s: only long notes get it

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const frequency = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Note {
  at: number; // beats from the start of the piece
  beats: number;
  midi: number;
  voice: keyof typeof VOICES;
  volume: number;
}

/** Splits "name:beats name ..." into names and lengths in beats (a length may be a fraction: "1/3"). */
export function parse(text: string): { name: string; beats: number }[] {
  let beats = 1;
  return text.split(/\s+/).map((token) => {
    const [name, length] = token.split(':');
    if (length) {
      const [a, b = '1'] = length.split('/');
      beats = Number(a) / Number(b);
    }
    return { name, beats };
  });
}

const pitchClass = (name: string) => SEMITONES[name[0]] + (name[1] === '#' ? 1 : 0);

/** The three notes of a chord, from `low` up. */
function chordNotes(name: string, low: number): number[] {
  const root = pitchClass(name);
  return [0, name.endsWith('m') ? 3 : 4, 7].map((step) => low + ((((root + step - low) % 12) + 12) % 12)).sort((a, b) => a - b);
}

/** Loudness of a flowing note `beat` beats into the piece, in gusts `every` so many beats (0.4..1). */
const gustAt = (beat: number, every: number) => 0.7 - 0.3 * Math.cos((beat / every) * Math.PI * 2);

/** All notes of a piece in the order they sound, and its length in beats. */
export function arrange({ sections, flow, bass }: Piece): { notes: Note[]; beats: number } {
  const notes: Note[] = [];
  let start = 0;
  for (const { chords, voices } of sections) {
    let end = start;
    for (const { voice, notes: line, volume = 1 } of voices) {
      let at = start;
      for (const { name, beats } of parse(line)) {
        if (name !== 'r') notes.push({ at, beats, midi: 12 * (Number(name.slice(-1)) + 1) + pitchClass(name), voice, volume });
        at += beats;
      }
      end = at;
    }
    // under the melody: a cello on the root and a soft chord, in some pieces also broken into flowing notes
    for (const { name, beats } of chords ? parse(chords) : []) {
      const triad = chordNotes(name, 55);
      const root = 40 + ((pitchClass(name) - 4 + 12) % 12);
      const every = bass ?? beats;
      for (let at = 0; at < beats; at += every) notes.push({ at: start + at, beats: every, midi: root, voice: 'cello', volume: 1 });
      for (const midi of triad) notes.push({ at: start, beats, midi, voice: 'pad', volume: 1 });
      if (flow) {
        const { step, pattern, volume = 1, gust } = flow;
        for (let k = 0; k * step < beats; k++) {
          const n = pattern[k % pattern.length];
          const at = start + k * step;
          notes.push({ at, beats: step, midi: triad[n % 3] + 12 * Math.floor(n / 3), voice: 'flow', volume: volume * (gust ? gustAt(at, gust) : 1) });
        }
      }
      start += beats;
    }
    start = Math.max(start, end);
  }
  return { notes: notes.sort((a, b) => a.at - b.at), beats: start };
}

/** Plays the game's melodies in the background with soft strings, a flute and drops in a hall; every part of the game has its own. */
export class Music implements MusicSource {
  private ctx: AudioContext | null = null;
  private master!: AudioNode;
  /** The part playing now, with its own volume, so that two can cross-fade. */
  private out: GainNode | null = null;
  private tail: AudioNode[] = []; // what `out` runs through
  private hall: AudioBuffer | null = null;
  private timer: number | null = null;
  private style: MusicStyle = 'menu';
  private piece = 0;
  private notes: Note[] = [];
  private beats = 0;
  private next = 0; // index of the next note
  private startTime = 0; // when the piece began
  private readonly waves = new Map<string, PeriodicWave>();

  /** Fades over to the music of another part of the game. */
  setStyle(style: MusicStyle): void {
    if (style === this.style) return;
    this.style = style;
    if (this.timer === null) return;
    this.fadeOut();
    this.begin();
  }

  start(ctx: AudioContext, out: AudioNode): void {
    if (this.ctx !== ctx) this.waves.clear();
    this.ctx = ctx;
    this.master = out;
    this.begin();
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.fadeOut();
  }

  private begin(): void {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN);
    // everything a little muffled, and part of it through the hall
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 3200;
    soft.Q.value = 0.3;
    const hall = ctx.createConvolver();
    hall.buffer = this.hallSound(ctx);
    const wet = ctx.createGain();
    wet.gain.value = REVERB_WET;
    out.connect(soft).connect(this.master);
    soft.connect(hall).connect(wet).connect(this.master);
    this.out = out;
    this.tail = [soft, wet];
    this.piece = 0;
    this.load(ctx.currentTime + 0.1);
  }

  /** Echo of a hall: noise dying away, duller and duller. */
  private hallSound(ctx: AudioContext): AudioBuffer {
    if (this.hall?.sampleRate === ctx.sampleRate) return this.hall;
    const length = Math.floor(ctx.sampleRate * REVERB_TIME);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const k = i / length;
        last += (Math.random() * 2 - 1 - last) * (0.5 - 0.42 * k);
        data[i] = last * Math.pow(1 - k, 2.6) * Math.min(1, i / 400);
      }
    }
    return (this.hall = buffer);
  }

  private fadeOut(): void {
    const { ctx, out, tail } = this;
    if (!ctx || !out) return;
    this.out = null;
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + FADE_OUT);
    window.setTimeout(() => [out, ...tail].forEach((node) => node.disconnect()), (FADE_OUT + REVERB_TIME) * 1000);
  }

  private load(at: number): void {
    Object.assign(this, arrange(PLAYLISTS[this.style][this.piece]));
    this.next = 0;
    this.startTime = at;
  }

  private schedule(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    for (;;) {
      const playlist = PLAYLISTS[this.style];
      const beat = 60 / playlist[this.piece].bpm;
      if (this.next >= this.notes.length) {
        const end = this.startTime + this.beats * beat;
        if (end > now + LOOKAHEAD) return;
        this.piece = (this.piece + 1) % playlist.length;
        this.load(Math.max(end, now) + (playlist.length > 1 ? PIECE_GAP : 0));
        continue;
      }
      const note = this.notes[this.next];
      let at = this.startTime + note.at * beat;
      if (at > now + LOOKAHEAD) return;
      if (at < now) {
        // a browser tab in the background is woken too rarely: go on from here instead of playing all the missed notes at once
        this.startTime += now - at;
        at = now;
      }
      this.play(note, at, note.beats * beat);
      this.next++;
    }
  }

  private wave(voice: keyof typeof VOICES): PeriodicWave {
    let wave = this.waves.get(voice);
    if (!wave) {
      const imag = new Float32Array([0, ...VOICES[voice].harmonics]);
      wave = this.ctx!.createPeriodicWave(new Float32Array(imag.length), imag);
      this.waves.set(voice, wave);
    }
    return wave;
  }

  /** One note: swells in, is held, and fades only when the next one has already begun (or rings out, like a drop). */
  private play({ midi, voice, volume }: Note, t: number, length: number): void {
    const ctx = this.ctx!;
    const v = VOICES[voice];
    const attack = Math.min(v.attack, length * 0.45);
    const end = t + length;
    const stop = v.ring ? t + v.ring : end + Math.min(v.release, length * 0.7);
    const g = ctx.createGain();
    const level = v.volume * volume;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    if (v.ring) {
      g.gain.setTargetAtTime(0, t + attack, v.ring / 5);
    } else {
      g.gain.linearRampToValueAtTime(level * 0.82, end);
      g.gain.linearRampToValueAtTime(0, stop);
    }
    g.connect(this.out!);
    const players = v.detune ? [-v.detune / 2, v.detune / 2] : [0];
    const oscillators = players.map((detune) => {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.wave(voice));
      osc.frequency.value = frequency(midi);
      osc.detune.value = detune;
      osc.connect(g);
      return osc;
    });
    if (v.vibrato && length > VIBRATO_AFTER * 1.6) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = VIBRATO_HZ;
      depth.gain.setValueAtTime(0, t + VIBRATO_AFTER);
      depth.gain.linearRampToValueAtTime(v.vibrato, t + VIBRATO_AFTER + 0.4);
      lfo.connect(depth);
      oscillators.forEach((osc) => depth.connect(osc.detune));
      lfo.start(t);
      lfo.stop(stop);
    }
    oscillators.forEach((osc) => {
      osc.start(t);
      osc.stop(stop + 0.02);
    });
    oscillators[0].onended = () => g.disconnect();
  }
}

/** The one background music instance (handed to the audio engine in main.ts). */
export const backgroundMusic = new Music();

/** Music of a match in the given mode. */
export function setMusicForMode(mode: GameMode): void {
  backgroundMusic.setStyle(mode);
}

/** Music of the menus. */
export function setMenuMusic(): void {
  backgroundMusic.setStyle('menu');
}
