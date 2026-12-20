import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { PAL } from '../scene/palette';

const SUN_X = 170;
const SUN_Y = 160;
const SUN_R = 56;
const RAY_COUNT = 14;
const RAY_LEN = 34;
const HIDDEN_SCALE = 0.85;
const SHINING_SCALE = 1.2;
const COVER_DX = 46; // the cover cloud sits a bit right and below the sun, so its top-left edge peeks out
const COVER_DY = 28;
const COVER_AWAY = 340; // px the cover cloud slides right when the sun comes out
const GLOW = 0xffe08a; // warm light over the whole scene while the sun shines
const GLOW_ALPHA = 0.16;
const GLOW_DEPTH = 1040; // above the yards, below the rain
const FADE_MS = 900;
const RAY_SPIN = 6; // degrees per second

const TEX_DISC = 'sun-disc';
const TEX_RAYS = 'sun-rays';

function createSunTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX_DISC)) return;
  const size = (SUN_R + RAY_LEN + 8) * 2;
  const c = size / 2;
  const g = scene.make.graphics({}, false);

  // rays: long and short ones alternating
  for (let i = 0; i < RAY_COUNT; i++) {
    const a = (i / RAY_COUNT) * Math.PI * 2;
    const len = SUN_R + (i % 2 ? RAY_LEN * 0.62 : RAY_LEN);
    const half = 0.12;
    const pts = [
      new Phaser.Math.Vector2(c + Math.cos(a - half) * (SUN_R - 6), c + Math.sin(a - half) * (SUN_R - 6)),
      new Phaser.Math.Vector2(c + Math.cos(a) * len, c + Math.sin(a) * len),
      new Phaser.Math.Vector2(c + Math.cos(a + half) * (SUN_R - 6), c + Math.sin(a + half) * (SUN_R - 6)),
    ];
    g.fillStyle(0xffb347, 1).fillPoints(pts, true);
    g.lineStyle(4, PAL.outline, 1).strokePoints(pts, true);
  }
  g.generateTexture(TEX_RAYS, size, size);
  g.clear();

  // disc with a calm, smiling face
  const d = SUN_R + 4;
  g.fillStyle(0xffd25a, 1).fillCircle(d, d, SUN_R);
  g.fillStyle(0xffe9a3, 1).fillCircle(d - SUN_R * 0.3, d - SUN_R * 0.3, SUN_R * 0.42);
  g.lineStyle(5, PAL.outline, 1).strokeCircle(d, d, SUN_R);
  g.fillStyle(PAL.outline, 1).fillEllipse(d - 17, d - 6, 9, 13).fillEllipse(d + 17, d - 6, 9, 13);
  g.fillStyle(0xff9f7a, 0.8).fillCircle(d - 30, d + 10, 8).fillCircle(d + 30, d + 10, 8);
  g.lineStyle(5, PAL.outline, 1).beginPath().arc(d, d + 4, 16, Math.PI * 0.18, Math.PI * 0.82).strokePath();
  g.generateTexture(TEX_DISC, d * 2, d * 2);
  g.destroy();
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

  constructor(private readonly scene: Phaser.Scene) {
    createSunTextures(scene);
    this.rays = scene.add.image(0, 0, TEX_RAYS);
    this.sun = scene.add
      .container(SUN_X, SUN_Y, [this.rays, scene.add.image(0, 0, TEX_DISC)])
      .setScale(HIDDEN_SCALE)
      .setDepth(-2.5); // between the sky and the drifting clouds
    // two copies of a striped cloud, shifted by half a stripe, so the sun doesn't shine through the gaps
    this.cover = scene.add
      .container(SUN_X + COVER_DX, SUN_Y + COVER_DY, [
        scene.add.image(0, 0, 'cloud3'),
        scene.add.image(4, 3.5, 'cloud3'),
      ])
      .setScale(1.05)
      .setDepth(-1.9);
    this.glow = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, GLOW, 1).setOrigin(0).setAlpha(0).setDepth(GLOW_DEPTH);
  }

  update(deltaMs: number): void {
    this.rays.angle += (RAY_SPIN * Math.min(deltaMs, 100)) / 1000;
  }

  /** The cloud slides away and the sun shines. */
  shine(): void {
    this.tweens(SUN_X + COVER_DX + COVER_AWAY, 0, SHINING_SCALE, GLOW_ALPHA);
  }

  /** Back behind the cloud. */
  hide(): void {
    this.tweens(SUN_X + COVER_DX, 1, HIDDEN_SCALE, 0);
  }

  private tweens(coverX: number, coverAlpha: number, scale: number, glow: number): void {
    const tw = this.scene.tweens;
    tw.killTweensOf([this.cover, this.sun, this.glow]);
    tw.add({ targets: this.cover, x: coverX, alpha: coverAlpha, duration: FADE_MS, ease: 'Sine.easeInOut' });
    tw.add({ targets: this.sun, scale, duration: FADE_MS, ease: 'Back.easeOut' });
    tw.add({ targets: this.glow, alpha: glow, duration: FADE_MS });
  }
}
