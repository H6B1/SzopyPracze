import Phaser from 'phaser';
import { COVER_ALL, VIEW } from '../core/view';
import { Rng } from '../core/rng';
import { skyY } from './Clouds';

const SUN_DX = 170; // from the left edge of the screen
const SUN_Y = 160;
const SUN_R = 56;
const RAY_COUNT = 16;
const RAY_LEN = 56; // long rays; the short ones are RAY_SHORT of it
const RAY_SHORT = 0.6;
const RAY_WAVE_AMP = 5; // px the rays wave sideways
const RAY_WAVES = 1.5; // half-waves along a long ray
const HIDDEN_SCALE = 0.85;
const SHINING_SCALE = 1.2;
const COVER_DX = 46; // the cover cloud sits a bit right and below the sun, so its top-left edge peeks out
const COVER_DY = 28;
const COVER_AWAY = 340; // px the cover cloud slides right when the sun comes out
const GLOW = 0xffe08a; // warm light over the whole scene while the sun shines
const GLOW_ALPHA = 0.16;
const GLOW_DEPTH = 1040; // above the yards, below the rain
const FADE_MS = 900;
const RAY_FRAMES = 12; // baked frames of the rays' wave, played in a loop
const RAY_WAVE_TIME = 1.6; // s for the wave to run once along the rays
const ROW_SPACING = 7; // same engraving stripes as the clouds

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
  // The dashes are the same in every frame; only the wave moves outward along them.
  const size = (SUN_R + RAY_LEN + RAY_WAVE_AMP + 10) * 2;
  const c = size / 2;
  const dashes = Array.from({ length: RAY_COUNT }, (_, i) => {
    const len = i % 2 === 0 ? RAY_LEN : RAY_LEN * RAY_SHORT;
    const out: [number, number][] = [];
    let d = SUN_R + 10;
    while (d < SUN_R + len) {
      const end = Math.min(SUN_R + len, d + 9 + rng.next() * 6);
      out.push([d, end]);
      d = end + 4;
    }
    return { len, out };
  });
  for (let frame = 0; frame < RAY_FRAMES; frame++) {
    const phase = (frame / RAY_FRAMES) * Math.PI * 2;
    const rays = document.createElement('canvas');
    rays.width = rays.height = size;
    const r = rays.getContext('2d')!;
    r.lineCap = 'round';
    /** Point at distance `d` from the center along ray angle `a`, pushed sideways by the wave. */
    const along = (a: number, d: number): [number, number] => {
      const side = Math.sin(((d - SUN_R) / 46) * Math.PI * RAY_WAVES - phase) * RAY_WAVE_AMP;
      return [c + Math.cos(a) * d - Math.sin(a) * side, c + Math.sin(a) * d + Math.cos(a) * side];
    };
    dashes.forEach(({ len, out }, i) => {
      const a = (i / RAY_COUNT) * Math.PI * 2;
      const long = i % 2 === 0;
      r.strokeStyle = long ? '#f2b84b' : '#f7d27e';
      for (const [from, to] of out) {
        r.lineWidth = (long ? 5.5 : 4) * (1 - ((from - SUN_R) / len) * 0.5);
        r.beginPath();
        for (let x = from; x <= to; x += 1.5) {
          const [px, py] = along(a, x);
          if (x === from) r.moveTo(px, py);
          else r.lineTo(px, py);
        }
        r.stroke();
      }
    });
    scene.textures.addCanvas(TEX_RAYS(frame), rays);
  }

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
    k.lineWidth = 5;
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
    k.lineWidth = 5.6 - t * 2.2;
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
 * The sun in the top-left corner of the sky. Usually it hides behind a cloud (a cloudy day);
 * when it comes out the cloud slides away, the sun grows and warm light falls on the whole scene.
 */
export class Sun {
  private readonly sun: Phaser.GameObjects.Container;
  private readonly rays: Phaser.GameObjects.Image;
  private readonly cover: Phaser.GameObjects.Container;
  private readonly glow: Phaser.GameObjects.Rectangle;
  private waveTime = 0;
  private shining = false;
  private clear = false;
  private x = SUN_DX;

  constructor(private readonly scene: Phaser.Scene) {
    createSunTextures(scene);
    this.rays = scene.add.image(0, 0, TEX_RAYS(0));
    this.sun = scene.add
      .container(0, 0, [this.rays, scene.add.image(0, 0, TEX_DISC)])
      .setScale(HIDDEN_SCALE)
      .setDepth(-2.5); // between the sky and the drifting clouds
    // two copies of a striped cloud, shifted by half a stripe, so the sun doesn't shine through the gaps
    this.cover = scene.add
      .container(0, 0, [
        scene.add.image(0, 0, 'cloud3'),
        scene.add.image(4, 3.5, 'cloud3'),
      ])
      .setScale(1.05)
      .setDepth(-1.9);
    this.glow = scene.add.rectangle(0, 0, COVER_ALL, COVER_ALL, GLOW, 1).setAlpha(0).setDepth(GLOW_DEPTH);
    this.place(VIEW.left + SUN_DX);
  }

  /** Puts the sun at `x` in the visible sky (again after the screen changed its shape). */
  place(x: number): void {
    this.x = x;
    this.sun.setPosition(x, skyY(SUN_Y));
    this.cover.setPosition(x + COVER_DX + (this.shining ? COVER_AWAY : 0), skyY(SUN_Y) + COVER_DY);
  }

  update(deltaMs: number): void {
    this.waveTime = (this.waveTime + Math.min(deltaMs, 100) / 1000) % RAY_WAVE_TIME;
    this.rays.setTexture(TEX_RAYS(Math.floor((this.waveTime / RAY_WAVE_TIME) * RAY_FRAMES)));
  }

  /** The cloud slides away and the sun shines. */
  shine(): void {
    this.shining = true;
    this.tweens(this.x + COVER_DX + COVER_AWAY, 0, SHINING_SCALE, GLOW_ALPHA);
  }

  /** Back behind the cloud. */
  hide(): void {
    this.shining = false;
    this.tweens(this.x + COVER_DX, this.clear ? 0 : 1, HIDDEN_SCALE, 0);
  }

  /** The cloud in front of the sun melts away with the others (for the rainbow), or comes back. */
  clearSky(on: boolean): void {
    this.clear = on;
    if (this.shining) return; // it's away already; hide() brings it back
    this.scene.tweens.killTweensOf(this.cover);
    this.scene.tweens.add({ targets: this.cover, x: this.x + COVER_DX, alpha: on ? 0 : 1, duration: 1500 });
  }

  private tweens(coverX: number, coverAlpha: number, scale: number, glow: number): void {
    const tw = this.scene.tweens;
    tw.killTweensOf([this.cover, this.sun, this.glow]);
    tw.add({ targets: this.cover, x: coverX, alpha: coverAlpha, duration: FADE_MS, ease: 'Sine.easeInOut' });
    tw.add({ targets: this.sun, scale, duration: FADE_MS, ease: 'Back.easeOut' });
    tw.add({ targets: this.glow, alpha: glow, duration: FADE_MS });
  }
}
