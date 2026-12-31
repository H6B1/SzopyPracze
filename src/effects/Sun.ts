import Phaser from 'phaser';
import { COVER_ALL, VIEW } from '../core/view';
import { Rng } from '../core/rng';
import { paintLater } from '../art/lazy';
import { glowTexture } from '../art/paint';

const SUN_R = 200;
const RAY_COUNT = 28;
const RAY_LEN = 120; // long rays; the short ones are RAY_SHORT of it
const RAY_SHORT = 0.6;
const RAY_WAVE_AMP = 8; // px the rays wave sideways
const RAY_WAVES = 1.5; // half-waves along a long ray
// the middle of the sun, right and down from the top left corner of the screen
const HIDDEN_AT = -300; // the whole sun with its halo is off the screen
const SHINING_AT = -50; // only a piece of it, less than a quarter, looks out of the corner
const GLOW = 0xffe08a; // warm light over the whole scene while the sun shines
const GLOW_ALPHA = 0.16;
const GLOW_DEPTH = 1040; // above the yards, below the rain
const SLIDE_MS = 1000;
const RAY_FRAMES = 12; // baked frames of the rays' wave, played in a loop
const RAY_WAVE_TIME = 1.6; // s for the wave to run once along the rays
const ROW_SPACING = 10; // engraving stripes like the clouds'

const TEX_DISC = 'sun-disc';
const TEX_RAYS = (frame: number) => `sun-rays-${frame}`;

/**
 * Sun in the style of the sky (an engraving, like the clouds): the disc is drawn with horizontal stripes,
 * lit and thick on the top left, thinner and deeper toward the bottom; the rays are thin engraved strokes.
 */
function createSunTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX_DISC)) return;
  const rng = new Rng(4242);

  // rays: wavy, made of short engraved dashes (thick by the sun, thinner outward), long and short ones alternating.
  // The dashes are the same in every frame; only the wave moves outward along them. Only the lower right quarter is
  // painted: the middle of the sun never comes onto the screen, and all the frames of the whole sun take a lot of memory.
  const size = SUN_R + RAY_LEN + RAY_WAVE_AMP + 10;
  const dashes = Array.from({ length: RAY_COUNT }, (_, i) => {
    const len = i % 2 === 0 ? RAY_LEN : RAY_LEN * RAY_SHORT;
    const out: [number, number][] = [];
    let d = SUN_R + 16;
    while (d < SUN_R + len) {
      const end = Math.min(SUN_R + len, d + 20 + rng.next() * 12);
      out.push([d, end]);
      d = end + 8;
    }
    return { len, out };
  });
  const paintRays = (frame: number) => {
    const phase = (frame / RAY_FRAMES) * Math.PI * 2;
    const rays = document.createElement('canvas');
    rays.width = rays.height = size;
    const r = rays.getContext('2d')!;
    r.lineCap = 'round';
    /** Point at distance `d` from the center along ray angle `a`, pushed sideways by the wave. */
    const along = (a: number, d: number): [number, number] => {
      const side = Math.sin(((d - SUN_R) / 100) * Math.PI * RAY_WAVES - phase) * RAY_WAVE_AMP;
      return [Math.cos(a) * d - Math.sin(a) * side, Math.sin(a) * d + Math.cos(a) * side];
    };
    dashes.forEach(({ len, out }, i) => {
      const a = (i / RAY_COUNT) * Math.PI * 2;
      const long = i % 2 === 0;
      r.strokeStyle = long ? '#f2b84b' : '#f7d27e';
      for (const [from, to] of out) {
        r.lineWidth = (long ? 9 : 7) * (1 - ((from - SUN_R) / len) * 0.5);
        r.beginPath();
        for (let x = from; x <= to; x += 2) {
          const [px, py] = along(a, x);
          if (x === from) r.moveTo(px, py);
          else r.lineTo(px, py);
        }
        r.stroke();
      }
    });
    scene.textures.addCanvas(TEX_RAYS(frame), rays);
  };
  for (let frame = 0; frame < RAY_FRAMES; frame++) paintLater(scene.textures, TEX_RAYS(frame), () => paintRays(frame));

  // disc: horizontal stripes inside a circle, with short random breaks like the clouds
  const pad = 14;
  const d = SUN_R + pad;
  const disc = document.createElement('canvas');
  disc.width = disc.height = d * 2;
  const k = disc.getContext('2d')!;
  k.lineCap = 'round';
  // soft warm shadow layer, offset down-right (like under the clouds)
  for (let y = -SUN_R; y <= SUN_R; y += ROW_SPACING) {
    const half = Math.sqrt(Math.max(0, SUN_R * SUN_R - y * y));
    k.strokeStyle = 'rgba(214,150,60,0.25)';
    k.lineWidth = 7;
    k.beginPath();
    k.moveTo(d - half + 7, d + y + 8);
    k.lineTo(d + half + 7, d + y + 8);
    k.stroke();
  }
  for (let y = -SUN_R + 3; y <= SUN_R - 2; y += ROW_SPACING) {
    const half = Math.sqrt(Math.max(0, SUN_R * SUN_R - y * y)) - 2;
    if (half < 3) continue;
    const t = (y + SUN_R) / (2 * SUN_R); // 0 at the top
    k.strokeStyle = t < 0.4 ? '#fff1b8' : t < 0.72 ? '#ffd96b' : '#f4b94a';
    k.lineWidth = 8 - t * 3;
    let x = -half;
    while (x < half) {
      const end = Math.min(half, x + 40 + rng.next() * 90);
      k.beginPath();
      k.moveTo(d + x, d + y);
      k.lineTo(d + end, d + y);
      k.stroke();
      x = end + 4 + rng.next() * 4;
    }
  }
  scene.textures.addCanvas(TEX_DISC, disc);
}

/**
 * The sun waits beyond the top left corner, where the sunbeams come from. When it shines, a piece of it slides out
 * and warm light falls on the whole scene; the scene makes the beams stronger meanwhile (see `out`).
 */
export class Sun {
  /** How far the sun is out: 0 = beyond the corner, 1 = shining (a little more while it bounces into place). */
  out = 0;
  private readonly sun: Phaser.GameObjects.Container;
  private readonly rays: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Rectangle;
  private waveTime = 0;

  constructor(private readonly scene: Phaser.Scene) {
    createSunTextures(scene);
    this.rays = scene.add.image(0, 0, TEX_RAYS(0)).setOrigin(0);
    // a halo and a full disc under the engraved stripes, so the sun stands out from its own beams
    const halo = scene.add.image(0, 0, glowTexture(scene)).setDisplaySize(SUN_R * 4, SUN_R * 4).setTint(0xffd970).setAlpha(0.8);
    const disc = scene.add.circle(0, 0, SUN_R - 1, 0xffc94f);
    this.sun = scene.add.container(0, 0, [halo, this.rays, disc, scene.add.image(0, 0, TEX_DISC)]).setDepth(-1.9).setVisible(false); // in front of the clouds, behind the hills
    this.glow = scene.add.rectangle(0, 0, COVER_ALL, COVER_ALL, GLOW, 1).setAlpha(0).setDepth(GLOW_DEPTH);
  }

  /** How big the sun is (again after the screen changed its shape). */
  place(scale: number): void {
    this.sun.setScale(scale);
    this.move();
  }

  update(deltaMs: number): void {
    this.move();
    if (!this.sun.visible) return;
    this.waveTime = (this.waveTime + Math.min(deltaMs, 100) / 1000) % RAY_WAVE_TIME;
    this.rays.setTexture(TEX_RAYS(Math.floor((this.waveTime / RAY_WAVE_TIME) * RAY_FRAMES)));
  }

  shine(): void {
    this.slide(1, GLOW_ALPHA, 'Back.easeOut');
  }

  hide(): void {
    this.slide(0, 0, 'Sine.easeInOut');
  }

  private move(): void {
    const at = (HIDDEN_AT + (SHINING_AT - HIDDEN_AT) * this.out) * this.sun.scale;
    this.sun.setPosition(VIEW.left + at, VIEW.top + at).setVisible(this.out > 0);
  }

  private slide(out: number, glow: number, ease: string): void {
    const tw = this.scene.tweens;
    tw.killTweensOf([this, this.glow]);
    tw.add({ targets: this, out, duration: SLIDE_MS, ease });
    tw.add({ targets: this.glow, alpha: glow, duration: SLIDE_MS });
  }
}
