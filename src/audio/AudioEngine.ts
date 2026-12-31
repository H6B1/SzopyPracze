import { MUSIC_VOLUME, SFX_VOLUME } from '../config';

export type Sfx =
  | 'click'
  | 'step'
  | 'take'
  | 'hang'
  | 'unhang'
  | 'deliver'
  | 'pickUp'
  | 'returnDirty'
  | 'warning'
  | 'carHorn'
  | 'busHorn'
  | 'kids'
  | 'splash'
  | 'plough'
  | 'snowThrow'
  | 'bird'
  | 'splat'
  | 'ball'
  | 'thunder'
  | 'sun'
  | 'rainbow'
  | 'tick'
  | 'wheelTick'
  | 'timeUp'
  | 'load'
  | 'washDone'
  | 'chute'
  | 'putDown'
  | 'eagle'
  | 'siren'
  | 'diesel'
  | 'chomp'
  | 'hiccup'
  | 'freeze'
  | 'bark'
  | 'roar'
  | 'whistle'
  | 'moo'
  | 'ufo'
  | 'laser';

export type Loop = 'rain' | 'wind' | 'tornado' | 'swarm' | 'engines' | 'flood';

/** Filter and loudness of each noise loop. */
const LOOPS: Record<Loop, { filter: BiquadFilterType; freq: number; q: number; gain: number }> = {
  rain: { filter: 'highpass', freq: 1800, q: 0.5, gain: 0.25 },
  wind: { filter: 'bandpass', freq: 500, q: 0.8, gain: 0.35 },
  tornado: { filter: 'bandpass', freq: 260, q: 1.5, gain: 0.9 },
  swarm: { filter: 'bandpass', freq: 3200, q: 9, gain: 0.8 },
  engines: { filter: 'lowpass', freq: 130, q: 6, gain: 0.9 },
  flood: { filter: 'lowpass', freq: 700, q: 0.7, gain: 0.45 },
};

/** Something that schedules music on the shared context (see Music.ts). */
export interface MusicSource {
  start(ctx: AudioContext, out: AudioNode): void;
  stop(): void;
}

/**
 * All game audio on one Web Audio context: synthesized cartoon effects, noise loops and the music.
 * The context starts on the first user gesture (browsers block audio before that).
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  private readonly loops = new Map<Loop, { src: AudioBufferSourceNode; gain: GainNode }>();
  private music: MusicSource | null = null;
  private musicPlaying = false;
  musicOn = true;
  soundsOn = true;

  /** Call once at startup: unlocks the context on the first tap / key press. */
  init(musicOn: boolean, soundsOn: boolean, music: MusicSource): void {
    this.musicOn = musicOn;
    this.soundsOn = soundsOn;
    this.music = music;
    const unlock = () => {
      this.ensureContext();
      void this.ctx?.resume();
      this.updateMusic();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = (this.ctx = new Ctx());
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = SFX_VOLUME;
    this.sfxBus.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = MUSIC_VOLUME;
    this.musicBus.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  private get ready(): AudioContext | null {
    return this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.updateMusic();
  }

  setSounds(on: boolean): void {
    this.soundsOn = on;
    if (!on) for (const l of [...this.loops.keys()]) this.stopLoop(l);
  }

  private updateMusic(): void {
    const ctx = this.ready;
    if (!ctx || !this.music) return;
    if (this.musicOn && !this.musicPlaying) {
      this.music.start(ctx, this.musicBus);
      this.musicPlaying = true;
    } else if (!this.musicOn && this.musicPlaying) {
      this.music.stop();
      this.musicPlaying = false;
    }
  }

  // ---- building blocks ----

  /** One oscillator note with a quick attack and exponential decay, optionally sliding in pitch. */
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number): void {
    const ctx = this.ready!;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Filtered noise burst (splashes, thuds, thunder). */
  private burst(dur: number, filter: BiquadFilterType, freq: number, vol: number, at = 0, freqTo?: number): void {
    const ctx = this.ready!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  play(sfx: Sfx): void {
    if (!this.soundsOn || !this.ready) return;
    switch (sfx) {
      case 'click':
        return this.tone(880, 0.06, 'triangle', 0.25);
      case 'step':
        return this.tone(220, 0.05, 'sine', 0.12, 0, 160);
      case 'take':
        return this.tone(330, 0.14, 'sine', 0.4, 0, 660); // "bloop" up
      case 'pickUp':
        return this.tone(300, 0.16, 'sine', 0.35, 0, 520);
      case 'hang':
        this.tone(1400, 0.03, 'square', 0.12); // the clothespin click
        this.tone(520, 0.18, 'triangle', 0.3, 0.03, 780);
        return;
      case 'unhang':
        return this.tone(700, 0.12, 'triangle', 0.3, 0, 420);
      case 'deliver':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.3, i * 0.07)); // ta-da arpeggio
        return;
      case 'returnDirty':
        this.burst(0.18, 'lowpass', 500, 0.4);
        this.tone(140, 0.2, 'sine', 0.35, 0, 90);
        return;
      case 'warning':
        this.tone(988, 0.18, 'sine', 0.3);
        this.tone(740, 0.3, 'sine', 0.3, 0.16);
        return;
      case 'carHorn':
        this.tone(392, 0.22, 'square', 0.12);
        this.tone(330, 0.32, 'square', 0.12, 0.25);
        return;
      case 'busHorn':
        this.tone(196, 0.35, 'sawtooth', 0.1);
        this.tone(247, 0.35, 'sawtooth', 0.08);
        this.tone(196, 0.5, 'sawtooth', 0.1, 0.45);
        this.tone(247, 0.5, 'sawtooth', 0.08, 0.45);
        return;
      case 'plough':
        // a growling engine and the beeps of the beacon
        this.tone(70, 1.4, 'sawtooth', 0.14, 0, 90);
        return [0, 0.4, 0.8].forEach((at) => this.tone(880, 0.18, 'square', 0.05, at));
      case 'snowThrow':
        return this.burst(0.7, 'bandpass', 1400, 0.45, 0, 400);
      case 'kids':
        // happy squeaks of the little raccoons
        [1320, 1560, 1180, 1760].forEach((f, i) => this.tone(f, 0.09, 'triangle', 0.18, i * 0.12, f * 1.25));
        return;
      case 'splash':
        return this.burst(0.5, 'bandpass', 2400, 0.6, 0, 500);
      case 'bird':
        for (let i = 0; i < 3; i++) this.tone(2200, 0.07, 'sine', 0.2, i * 0.11, 3400);
        return;
      case 'splat':
        this.tone(520, 0.12, 'sine', 0.3, 0, 140); // a soft wet plop
        return this.burst(0.12, 'lowpass', 900, 0.25);
      case 'ball':
        this.tone(260, 0.25, 'sine', 0.45, 0, 120); // boing
        this.tone(390, 0.2, 'triangle', 0.2, 0.02, 180);
        return;
      case 'sun':
        // warm, bright rising chord: the sun comes out
        [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.6 - i * 0.06, 'sine', 0.22, i * 0.09));
        return this.tone(1568, 0.5, 'triangle', 0.08, 0.45, 2093);
      case 'rainbow':
        // a glittering scale up and down, one note per color and back
        return [523, 587, 659, 784, 880, 1047, 880, 1047, 1319].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.16, i * 0.08));
      case 'thunder':
        return this.burst(1.8, 'lowpass', 400, 0.7, 0, 60);
      case 'tick':
        return this.tone(1200, 0.04, 'square', 0.08);
      case 'wheelTick':
        return this.tone(420, 0.07, 'sine', 0.14, 0, 340); // a soft tap of the pointer on a peg
      case 'load':
        // the washer door: a thump and a click
        this.tone(160, 0.14, 'sine', 0.4, 0, 110);
        return this.tone(1100, 0.03, 'square', 0.1, 0.1);
      case 'washDone':
        [784, 988, 1175].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.25, i * 0.14)); // the washer's little tune
        return;
      case 'chute':
        this.burst(0.3, 'lowpass', 700, 0.4);
        return this.tone(300, 0.2, 'sine', 0.25, 0.05, 160);
      case 'putDown':
        return this.tone(380, 0.12, 'sine', 0.3, 0, 220);
      case 'eagle':
        // three long, falling screeches, much louder than everything else
        for (let i = 0; i < 3; i++) {
          this.tone(3300, 0.7, 'sawtooth', 0.7, i * 0.8, 1700);
          this.tone(3420, 0.7, 'square', 0.35, i * 0.8, 1780);
          this.burst(0.5, 'bandpass', 3600, 0.6, i * 0.8, 2000);
        }
        return;
      case 'siren':
        for (let i = 0; i < 2; i++) {
          this.tone(420, 0.75, 'sawtooth', 0.22, i * 1.4, 840);
          this.tone(840, 0.75, 'sawtooth', 0.22, 0.7 + i * 1.4, 420);
        }
        return;
      case 'diesel':
        for (let i = 0; i < 14; i++) this.tone(70, 0.1, 'sawtooth', 0.4, i * 0.12, 45); // rattling
        this.tone(233, 0.9, 'square', 0.12, 0.6);
        this.tone(277, 0.9, 'square', 0.12, 0.6);
        return;
      case 'chomp':
        this.burst(0.07, 'highpass', 2500, 0.4);
        return this.burst(0.07, 'highpass', 1800, 0.4, 0.1);
      case 'hiccup':
        return this.tone(260, 0.1, 'square', 0.25, 0, 900);
      case 'freeze':
        // glassy crackle
        [2100, 2637, 3136, 3951].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.18, i * 0.05));
        return this.burst(0.15, 'highpass', 3000, 0.35);
      case 'bark':
        [0, 0.22, 0.6, 0.8].forEach((at, i) => {
          this.tone(i % 2 ? 520 : 390, 0.12, 'sawtooth', 0.3, at, 190);
          this.burst(0.08, 'bandpass', 900, 0.3, at);
        });
        return;
      case 'roar':
        this.tone(150, 1.3, 'sawtooth', 0.45, 0, 55);
        this.tone(157, 1.3, 'square', 0.2, 0, 60);
        return this.burst(1.3, 'lowpass', 600, 0.5, 0, 150);
      case 'whistle':
        this.tone(1500, 0.18, 'sine', 0.3, 0, 1900);
        return this.tone(1900, 0.35, 'sine', 0.3, 0.22, 1300);
      case 'moo':
        this.tone(130, 0.35, 'sawtooth', 0.22, 0, 185);
        return this.tone(185, 0.8, 'sawtooth', 0.22, 0.3, 115);
      case 'ufo':
        // a wobbling theremin
        for (let i = 0; i < 8; i++) this.tone(i % 2 ? 700 : 480, 0.24, 'sine', 0.22, i * 0.18, i % 2 ? 480 : 700);
        return;
      case 'laser':
        this.tone(2400, 0.5, 'sawtooth', 0.3, 0, 120);
        return this.burst(0.8, 'lowpass', 900, 0.6, 0.15, 80);
      case 'timeUp':
        [784, 659, 523].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.35, i * 0.15));
        this.tone(392, 0.7, 'triangle', 0.35, 0.45);
        return;
    }
  }

  /** Continuous filtered noise (rain, wind) with a slow fade in. */
  startLoop(loop: Loop): void {
    const ctx = this.ready;
    if (!ctx || !this.soundsOn || this.loops.has(loop)) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    const { filter, freq, q, gain } = LOOPS[loop];
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 1.2);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start();
    this.loops.set(loop, { src, gain: g });
  }

  stopLoop(loop: Loop): void {
    const l = this.loops.get(loop);
    if (!l || !this.ctx) return;
    this.loops.delete(loop);
    const t = this.ctx.currentTime;
    l.gain.gain.cancelScheduledValues(t);
    l.gain.gain.setValueAtTime(Math.max(0.0001, l.gain.gain.value), t);
    l.gain.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    l.src.stop(t + 1.1);
  }

  stopAllLoops(): void {
    for (const l of [...this.loops.keys()]) this.stopLoop(l);
  }
}

export const audio = new AudioEngine();
