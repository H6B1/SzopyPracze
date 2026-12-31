import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { CLOUD_COUNT, CLOUD_DRIFT_SPEED, CLOUD_SHAPE_COUNT } from '../config';
import { Rng } from '../core/rng';
import { paintLater } from '../art/lazy';

interface Blob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

const ROW_SPACING = 7;
const LANES = [95, 175, 250]; // cloud heights

/** Height in the visible sky: when the camera is close, the sky is lower and thinner, so the heights are squeezed into it. */
export function skyY(y: number): number {
  return VIEW.top <= 0 ? y : VIEW.top + y * SKY_SQUEEZE;
}
const SKY_SQUEEZE = 0.6;
const FADE_TIME = 1.5; // s for the clouds to melt away
const PAD = 24;

/** Random cloud outline: a handful of overlapping ellipses, sometimes with a flat bottom. */
function randomBlobs(rng: Rng): { blobs: Blob[]; cutY: number | null } {
  const count = 3 + Math.floor(rng.next() * 5);
  const width = rng.range(220, 540);
  const blobs: Blob[] = [];
  const tall = Math.floor(rng.next() * count); // one blob stands out as a bump
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const rx = rng.range(36, 100) * (0.7 + 0.5 * Math.sin(Math.PI * t));
    const ry = rx * rng.range(0.32, 0.62) * (i === tall ? 1.5 : 1);
    blobs.push({ cx: t * width + rng.range(-16, 16), cy: rng.range(-22, 18) - (i === tall ? 14 : 0), rx, ry });
  }
  const bottom = Math.max(...blobs.map((b) => b.cy + b.ry));
  return { blobs, cutY: rng.next() < 0.5 ? bottom - rng.range(6, 16) : null };
}

/**
 * Draws one cloud as engraved horizontal stripes with depth: bright thick stripes on top,
 * thinner mint-grey ones at the bottom, over a soft offset shadow layer.
 */
function drawCloudCanvas(rng: Rng): HTMLCanvasElement {
  const { blobs, cutY } = randomBlobs(rng);
  const minX = Math.min(...blobs.map((b) => b.cx - b.rx));
  const maxX = Math.max(...blobs.map((b) => b.cx + b.rx));
  const top = Math.min(...blobs.map((b) => b.cy - b.ry));
  const bottom = cutY ?? Math.max(...blobs.map((b) => b.cy + b.ry));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(maxX - minX + PAD * 2);
  canvas.height = Math.ceil(bottom - top + PAD * 2);
  const c = canvas.getContext('2d')!;
  c.lineCap = 'round';
  const ox = PAD - minX;
  const oy = PAD - top;

  const rows: { y: number; k: number; spans: [number, number][] }[] = [];
  for (let y = top; y <= bottom; y += ROW_SPACING) {
    const spans: [number, number][] = [];
    for (const b of blobs) {
      const k = (y - b.cy) / b.ry;
      if (Math.abs(k) >= 1) continue;
      const half = b.rx * Math.sqrt(1 - k * k);
      spans.push([b.cx - half, b.cx + half]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const s of spans) {
      const last = merged[merged.length - 1];
      if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
      else merged.push([s[0], s[1]]);
    }
    rows.push({ y, k: (y - top) / Math.max(1, bottom - top), spans: merged });
  }

  // soft shadow layer, offset down-right
  c.strokeStyle = 'rgba(95,150,130,0.28)';
  for (const r of rows) {
    c.lineWidth = 5;
    for (const [a, b] of r.spans) {
      c.beginPath();
      c.moveTo(a + ox + 9, r.y + oy + 10);
      c.lineTo(b + ox + 9, r.y + oy + 10);
      c.stroke();
    }
  }
  // main stripes: lit top, shaded bottom (thinner and darker), short random breaks like engraving
  for (const r of rows) {
    c.strokeStyle = r.k < 0.42 ? '#ffffff' : r.k < 0.72 ? '#e6f5ef' : '#c4e1d6';
    c.lineWidth = 5.2 - r.k * 2.4;
    for (const [a, b] of r.spans) {
      let x = a + 3;
      while (x < b - 3) {
        const len = rng.range(80, 220);
        const end = Math.min(b - 3, x + len);
        c.beginPath();
        c.moveTo(x + ox, r.y + oy);
        c.lineTo(end + ox, r.y + oy);
        c.stroke();
        x = end + rng.range(4, 8);
      }
    }
  }
  return canvas;
}

export function createCloudTextures(scene: Phaser.Scene): void {
  for (let i = 0; i < CLOUD_SHAPE_COUNT; i++) {
    const key = `cloud${i}`;
    paintLater(scene.textures, key, () => scene.textures.addCanvas(key, drawCloudCanvas(new Rng(9100 + i * 31))));
  }
}

interface CloudSprite {
  img: Phaser.GameObjects.Image;
  lane: number; // index into LANES, keeps clouds from piling up
  depthFactor: number; // bigger/closer clouds move faster
  alpha: number; // when the clouds are not hidden
}

/** Saved cloud layout, so a restarted scene (e.g. the menu) keeps its sky. */
export interface CloudState {
  texture: string;
  x: number;
  y: number;
  scale: number;
  alpha: number;
}

/** Sky clouds: drift very slowly; wind pushes them (light: slowly, strong: fast). */
export class Clouds {
  /** The clouds melt away (for the rainbow) and come back when it's off again. */
  hidden = false;
  private visibility = 1;
  private readonly sprites: CloudSprite[] = [];

  constructor(scene: Phaser.Scene, depth: number, restore?: CloudState[]) {
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const img = scene.add.image(0, 0, 'cloud0').setDepth(depth);
      this.sprites.push({ img, lane: i % LANES.length, depthFactor: 1, alpha: 1 });
      const saved = restore?.[i];
      if (saved) {
        img.setTexture(saved.texture).setPosition(saved.x, saved.y).setScale(saved.scale).setAlpha(saved.alpha);
        this.sprites[i].depthFactor = saved.scale;
        this.sprites[i].alpha = saved.alpha;
      } else {
        this.respawn(this.sprites[i], VIEW.left + (i / CLOUD_COUNT) * (VIEW.right - VIEW.left) + Phaser.Math.FloatBetween(-80, 80));
      }
    }
  }

  snapshot(): CloudState[] {
    return this.sprites.map(({ img }) => ({ texture: img.texture.key, x: img.x, y: img.y, scale: img.scaleX, alpha: img.alpha }));
  }

  private respawn(s: CloudSprite, x: number): void {
    const scale = Phaser.Math.FloatBetween(0.85, 1.15);
    s.depthFactor = scale;
    s.img.setTexture(`cloud${Phaser.Math.Between(0, CLOUD_SHAPE_COUNT - 1)}`);
    s.alpha = Phaser.Math.FloatBetween(0.85, 1);
    s.img.setScale(scale).setAlpha(s.alpha * this.visibility);
    s.img.setPosition(x, skyY(LANES[s.lane]) + Phaser.Math.FloatBetween(-15, 15));
  }

  update(deltaMs: number, windPush: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    this.visibility = Phaser.Math.Clamp(this.visibility + (this.hidden ? -dt : dt) / FADE_TIME, 0, 1);
    for (const s of this.sprites) {
      s.img.setAlpha(s.alpha * this.visibility);
      s.img.x += (CLOUD_DRIFT_SPEED + windPush) * s.depthFactor * dt;
      if (s.img.x - s.img.displayWidth / 2 > VIEW.right + 40) {
        this.respawn(s, VIEW.left - s.img.displayWidth / 2 - 20);
      }
    }
  }
}
