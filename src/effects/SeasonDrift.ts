import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { LOOK } from '../scene/season';

const DEPTH = 1090; // above the yards and the rain, below the wind
const MAX = 80;

interface Bit {
  img: Phaser.GameObjects.Image;
  x: number;
  vy: number;
  phase: number;
  amp: number;
  spin: number;
  age: number;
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

/** Petals, falling leaves or snowflakes of the season, drifting down all match long. */
export class SeasonDrift {
  private readonly bits: Bit[] = [];
  private budget = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  update(deltaMs: number): void {
    const look = LOOK.drift;
    if (!look) return;
    const dt = Math.min(deltaMs, 100) / 1000;
    this.budget += look.perSecond * dt;
    while (this.budget >= 1) {
      this.budget -= 1;
      if (this.bits.length >= MAX) continue;
      const x = Phaser.Math.FloatBetween(VIEW.left, VIEW.right);
      const img = this.scene.add
        .image(x, VIEW.top - 20, look.kind)
        .setTint(Phaser.Utils.Array.GetRandom(look.tints))
        .setScale(look.kind === 'leaf' ? Phaser.Math.FloatBetween(0.4, 0.7) : Phaser.Math.FloatBetween(0.6, 1.2))
        .setDepth(DEPTH);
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
}
