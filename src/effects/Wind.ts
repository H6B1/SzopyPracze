import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { CLOUD_WIND_PUSH_LIGHT, CLOUD_WIND_PUSH_STRONG } from '../config';

export type WindStrength = 'none' | 'light' | 'strong';

interface Leaf {
  img: Phaser.GameObjects.Image;
  vx: number;
  baseY: number;
  drift: number; // slow downward drift, px/s
  phase: number;
  amp: number;
  freq: number;
  spin: number;
  age: number;
}

interface Streak {
  x: number;
  y: number;
  len: number;
  speed: number;
  phase: number;
  amp: number;
  age: number;
  life: number;
}

const LEAF_TINTS = [0x8fb34a, 0xe0b04a, 0xe2674a, 0xb9744a, 0x6fae7c, 0xc4553a];
const FIELD_TOP = 110; // wind lives between the HUD and the road
const FIELD_BOTTOM = 960;

/** Texture "leaf" (white, tinted at runtime); call once from the boot scene. */
export function createLeafTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('leaf')) return;
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 22;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(3, 11);
  c.quadraticCurveTo(20, -5, 37, 11);
  c.quadraticCurveTo(20, 27, 3, 11);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.3)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 11);
  c.lineTo(32, 11);
  c.stroke();
  scene.textures.addCanvas('leaf', canvas);
}

/**
 * Animated wind: leaves and swirling streaks blow from left to right.
 * `start()` fades the wind in for `duration` seconds and fades it out again.
 */
export class Wind {
  strength: WindStrength = 'none';
  private intensity = 0;
  private remaining = 0;
  private leaves: Leaf[] = [];
  private streaks: Streak[] = [];
  private leafBudget = 0;
  private streakBudget = 0;
  private readonly gfx: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(1100);
  }

  start(strength: 'light' | 'strong', durationSeconds: number): void {
    this.strength = strength;
    this.remaining = durationSeconds;
  }

  /** Extra cloud speed (px/s) caused by the current wind, faded in and out smoothly. */
  get cloudPush(): number {
    return this.intensity * (this.strength === 'strong' ? CLOUD_WIND_PUSH_STRONG : CLOUD_WIND_PUSH_LIGHT);
  }

  get active(): boolean {
    return this.strength !== 'none';
  }

  update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    if (this.strength !== 'none') {
      this.remaining -= dt;
      if (this.remaining <= 0) this.strength = 'none';
    }
    const target = this.strength === 'none' ? 0 : 1;
    this.intensity += Math.sign(target - this.intensity) * Math.min(Math.abs(target - this.intensity), dt * 1.2);

    const strong = this.strength === 'strong';
    if (this.intensity > 0.02) {
      this.leafBudget += (strong ? 14 : 4.5) * this.intensity * dt;
      this.streakBudget += (strong ? 4.5 : 1.4) * this.intensity * dt;
    }
    while (this.leafBudget >= 1) {
      this.leafBudget -= 1;
      this.spawnLeaf(strong);
    }
    while (this.streakBudget >= 1) {
      this.streakBudget -= 1;
      this.spawnStreak(strong);
    }

    this.updateLeaves(dt);
    this.drawStreaks(dt);
  }

  private spawnLeaf(strong: boolean): void {
    if (this.leaves.length > 90) return;
    const img = this.scene.add.image(VIEW.left - 40, 0, 'leaf').setDepth(1101);
    img.setTint(Phaser.Utils.Array.GetRandom(LEAF_TINTS));
    img.setScale(Phaser.Math.FloatBetween(0.8, 1.4));
    const leaf: Leaf = {
      img,
      vx: strong ? Phaser.Math.FloatBetween(650, 980) : Phaser.Math.FloatBetween(240, 380),
      baseY: Phaser.Math.FloatBetween(FIELD_TOP, FIELD_BOTTOM),
      drift: Phaser.Math.FloatBetween(10, 50),
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      amp: strong ? Phaser.Math.FloatBetween(20, 70) : Phaser.Math.FloatBetween(14, 44),
      freq: Phaser.Math.FloatBetween(2.2, 4.5),
      spin: Phaser.Math.FloatBetween(-7, 7),
      age: 0,
    };
    img.y = leaf.baseY;
    this.leaves.push(leaf);
  }

  private updateLeaves(dt: number): void {
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i];
      l.age += dt;
      l.img.x += l.vx * dt;
      l.baseY += l.drift * dt;
      l.img.y = l.baseY + Math.sin(l.age * l.freq + l.phase) * l.amp;
      l.img.rotation += l.spin * dt;
      if (l.img.x > VIEW.right + 60 || l.img.y > VIEW.bottom + 40) {
        l.img.destroy();
        this.leaves.splice(i, 1);
      }
    }
  }

  private spawnStreak(strong: boolean): void {
    this.streaks.push({
      x: Phaser.Math.FloatBetween(VIEW.left - 200, VIEW.left + (VIEW.right - VIEW.left) * 0.7),
      y: Phaser.Math.FloatBetween(FIELD_TOP, FIELD_BOTTOM),
      len: strong ? Phaser.Math.FloatBetween(220, 420) : Phaser.Math.FloatBetween(120, 240),
      speed: strong ? Phaser.Math.FloatBetween(1100, 1500) : Phaser.Math.FloatBetween(380, 560),
      phase: Phaser.Math.FloatBetween(0, 6),
      amp: Phaser.Math.FloatBetween(5, strong ? 16 : 11),
      age: 0,
      life: strong ? Phaser.Math.FloatBetween(0.7, 1.1) : Phaser.Math.FloatBetween(1.2, 1.9),
    });
  }

  /** Streak = wavy line that ends in a small curl, fading in and out over its life. */
  private drawStreaks(dt: number): void {
    const g = this.gfx;
    g.clear();
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.age += dt;
      s.x += s.speed * dt;
      const k = s.age / s.life;
      if (k >= 1 || s.x > VIEW.right + 100) {
        this.streaks.splice(i, 1);
        continue;
      }
      const alpha = Math.sin(Math.PI * k) * 0.85;
      const bodyPoints = 16;
      const wave = (t: number) => Math.sin(s.phase + t * 5 + s.age * 6) * s.amp;
      for (const [offset, width, a] of [[0, 5, alpha], [14, 3, alpha * 0.6]] as const) {
        g.lineStyle(width, 0xffffff, a);
        g.beginPath();
        for (let p = 0; p <= bodyPoints; p++) {
          const t = p / bodyPoints;
          const px = s.x + t * s.len;
          const py = s.y + offset + wave(t);
          if (p === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        // curl at the head
        const hx = s.x + s.len;
        const hy = s.y + offset + wave(1);
        const r = 11 - offset * 0.3;
        for (let a2 = 0.25; a2 <= Math.PI * 1.65; a2 += 0.25) {
          g.lineTo(hx + r * Math.sin(a2), hy - r + r * Math.cos(a2));
        }
        g.strokePath();
      }
    }
  }
}
