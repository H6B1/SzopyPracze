import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { LOOK, type SeasonLook } from '../scene/season';

const DEPTH = 1090; // in a match: above the yards and the rain, below the wind
const MAX = 300;

interface Bit {
  img: Phaser.GameObjects.Image;
  x: number;
  vy: number;
  phase: number;
  amp: number;
  spin: number;
  age: number;
}

/** Saved bits in the air, so a restarted scene (the menu) keeps them. */
export interface DriftState {
  look: SeasonLook['drift'];
  bits: { x: number; y: number; rotation: number; scale: number; tint: number; vy: number; phase: number; amp: number; spin: number; age: number }[];
}

/** Texture "flake" (a soft white dot); call once from the boot scene. */
export function createFlakeTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('flake')) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 14;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#ffffff';
  c.strokeStyle = 'rgba(90,120,150,0.55)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(7, 7, 5.5, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  scene.textures.addCanvas('flake', canvas);
}

/** Petals, falling leaves or snowflakes of the season, drifting down all the time. */
export class SeasonDrift {
  private readonly bits: Bit[] = [];
  private budget = 0;
  private filled = false;

  constructor(private readonly scene: Phaser.Scene, private readonly depth = DEPTH, restore?: DriftState) {
    if (!LOOK.drift || restore?.look !== LOOK.drift) return; // another season: start with its own
    this.filled = true;
    for (const { y, rotation, scale, tint, ...motion } of restore.bits) {
      const img = scene.add.image(motion.x, y, LOOK.drift.kind).setTint(tint).setScale(scale).setRotation(rotation).setDepth(depth);
      this.bits.push({ img, ...motion });
    }
  }

  snapshot(): DriftState {
    return { look: LOOK.drift, bits: this.bits.map(({ img, ...motion }) => ({ y: img.y, rotation: img.rotation, scale: img.scaleX, tint: img.tintTopLeft, ...motion })) };
  }

  update(deltaMs: number): void {
    const look = LOOK.drift;
    if (!look) return;
    const dt = Math.min(deltaMs, 100) / 1000;
    if (!this.filled) {
      // the air is full from the start, not only once the first ones have come down
      this.filled = true;
      const count = (look.perSecond * (VIEW.bottom - VIEW.top)) / look.fall;
      for (let i = 0; i < count; i++) this.spawn(look, Phaser.Math.FloatBetween(VIEW.top, VIEW.bottom));
    }
    this.budget += look.perSecond * dt;
    while (this.budget >= 1) {
      this.budget -= 1;
      this.spawn(look, VIEW.top - 20);
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.age += dt;
      b.img.y += b.vy * dt;
      b.img.x = b.x + Math.sin(b.phase + b.age * 1.3) * b.amp;
      b.img.rotation += b.spin * dt;
      if (b.img.y > VIEW.bottom + 20) {
        b.img.destroy();
        this.bits.splice(i, 1);
      }
    }
  }

  private spawn(look: NonNullable<SeasonLook['drift']>, y: number): void {
    if (this.bits.length >= MAX) return;
    const x = Phaser.Math.FloatBetween(VIEW.left, VIEW.right);
    const img = this.scene.add
      .image(x, y, look.kind)
      .setTint(Phaser.Utils.Array.GetRandom(look.tints))
      .setScale(look.kind === 'leaf' ? Phaser.Math.FloatBetween(0.5, 0.9) : Phaser.Math.FloatBetween(0.6, 1.4))
      .setDepth(this.depth);
    this.bits.push({
      img,
      x,
      vy: look.fall * Phaser.Math.FloatBetween(0.7, 1.4),
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      amp: Phaser.Math.FloatBetween(10, 40),
      spin: look.kind === 'leaf' ? Phaser.Math.FloatBetween(-2, 2) : 0,
      age: 0,
    });
  }
}
