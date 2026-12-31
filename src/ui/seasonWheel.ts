import Phaser from 'phaser';
import { canvasTexture, dropWithScene } from '../art/paint';
import { SEASONS, type Season } from '../config';
import { uiScale } from '../core/view';
import { UI } from './theme';

export const WHEEL_RADIUS = 1000;
export const WHEEL_SLICES = 8; // every season twice
export const WHEEL_SLICE = 360 / WHEEL_SLICES; // degrees
const RIM = 46; // width of the golden rim
const PAD = 60; // room for the shadow
const SIZE = (WHEEL_RADIUS + PAD) * 2;
const PHONE_SHARPNESS = 0.7; // the wheel is huge; on a small screen this is sharp enough and takes half the memory
const GLOW_SHARPNESS = 0.5; // soft anyway
const INNER = WHEEL_RADIUS - RIM;
const POINTER = { w: 120, h: 150 };

/** Colors of a season's slice: its sky (rim to middle), two hills, and the bits in the air. */
const SLICES: Record<Season, { sky: [string, string]; hills: [string, string]; bits: string }> = {
  spring: { sky: ['#d3edf0', '#eef7d8'], hills: ['#c3e08e', '#a5cf74'], bits: '#f7b9cc' },
  summer: { sky: ['#ffe07a', '#fff0b8'], hills: ['#f7cf5e', '#eebb45'], bits: '#fff6cf' },
  autumn: { sky: ['#f8c78c', '#fbe0b8'], hills: ['#ec9f5a', '#dc8344'], bits: '#c9592c' },
  winter: { sky: ['#bcd9ee', '#e3f0f8'], hills: ['#f5fafd', '#dcebf5'], bits: '#ffffff' },
};

/** Outline of a slice pointing up, `r` long. */
function slicePath(c: CanvasRenderingContext2D, r: number): void {
  const half = (WHEEL_SLICE / 2) * Phaser.Math.DEG_TO_RAD;
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, r, -Math.PI / 2 - half, -Math.PI / 2 + half);
  c.closePath();
}

/** One slice as a little landscape of its season: sky, two soft hills, petals, sparks, leaves or snow in the air. */
function drawSlice(c: CanvasRenderingContext2D, season: Season, seed: number): void {
  const { sky, hills, bits } = SLICES[season];
  c.save();
  slicePath(c, INNER);
  c.clip();
  const light = c.createRadialGradient(0, 0, INNER * 0.55, 0, 0, INNER);
  light.addColorStop(0, sky[1]);
  light.addColorStop(1, sky[0]);
  c.fillStyle = light;
  c.fillRect(-INNER, -INNER, INNER * 2, INNER);
  // bits in the air, along the edges: the middle is for the icon and the name
  const rng = new Phaser.Math.RandomDataGenerator([`${season}${seed}`]);
  c.fillStyle = bits;
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const a = side * rng.realInRange(0.5, 0.95) * (WHEEL_SLICE / 2) * Phaser.Math.DEG_TO_RAD;
    const r = INNER * rng.realInRange(0.66, 0.97);
    c.save();
    c.translate(Math.sin(a) * r, -Math.cos(a) * r);
    c.rotate(rng.realInRange(0, Math.PI));
    c.globalAlpha = rng.realInRange(0.45, 0.9);
    c.beginPath();
    const size = rng.realInRange(6, 12);
    if (season === 'spring' || season === 'autumn') c.ellipse(0, 0, size * 1.5, size * 0.7, 0, 0, Math.PI * 2);
    else c.arc(0, 0, size * 0.75, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  hills.forEach((color, k) => {
    const y = -INNER * (0.67 - k * 0.07);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-INNER, 0);
    for (let x = -INNER; x <= INNER; x += 20) c.lineTo(x, y + Math.sin(x / 130 + k * 2.4) * 22);
    c.lineTo(INNER, 0);
    c.fill();
  });
  c.restore();
}

/** The disc: landscapes of the seasons in a golden rim with a peg between every two; slice 0 is at the top. */
export function addWheel(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const sharp = uiScale(scene) > 1 ? PHONE_SHARPNESS : 1;
  const key = canvasTexture(scene, 'season-wheel', SIZE * sharp, SIZE * sharp, (c) => {
    c.scale(sharp, sharp);
    c.translate(SIZE / 2, SIZE / 2);
    const circle = (r: number) => {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
    };
    c.save();
    c.shadowColor = 'rgba(36,64,30,0.45)';
    c.shadowBlur = PAD * 0.8;
    c.fillStyle = UI.inkCss;
    circle(WHEEL_RADIUS);
    c.fill();
    c.restore();

    for (let i = 0; i < WHEEL_SLICES; i++) {
      c.save();
      c.rotate(i * WHEEL_SLICE * Phaser.Math.DEG_TO_RAD);
      drawSlice(c, SEASONS[i % SEASONS.length], i);
      c.restore();
    }
    // soft cream seams instead of hard lines
    const seam = (i: number) => (i + 0.5) * WHEEL_SLICE * Phaser.Math.DEG_TO_RAD;
    c.strokeStyle = '#fffaf0';
    c.lineWidth = 9;
    for (let i = 0; i < WHEEL_SLICES; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.sin(seam(i)) * INNER, -Math.cos(seam(i)) * INNER);
      c.stroke();
    }

    // the rim: gold with a light edge, a thin ink line on both sides
    const gold = c.createRadialGradient(0, 0, INNER, 0, 0, WHEEL_RADIUS);
    gold.addColorStop(0, '#d79a35');
    gold.addColorStop(0.45, '#ffdc84');
    gold.addColorStop(1, '#e0a63f');
    c.strokeStyle = gold;
    c.lineWidth = RIM;
    circle(WHEEL_RADIUS - RIM / 2);
    c.stroke();
    c.strokeStyle = UI.inkCss;
    c.lineWidth = 5;
    circle(WHEEL_RADIUS - 2);
    c.stroke();
    circle(INNER);
    c.stroke();
    for (let i = 0; i < WHEEL_SLICES; i++) {
      const x = Math.sin(seam(i)) * (WHEEL_RADIUS - RIM / 2);
      const y = -Math.cos(seam(i)) * (WHEEL_RADIUS - RIM / 2);
      const pearl = c.createRadialGradient(x - 5, y - 6, 2, x, y, 17);
      pearl.addColorStop(0, '#ffffff');
      pearl.addColorStop(1, '#f3dfb4');
      c.fillStyle = pearl;
      c.beginPath();
      c.arc(x, y, 16, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 4;
      c.stroke();
    }
  });
  dropWithScene(scene, key);
  return scene.add.image(0, 0, key).setDisplaySize(SIZE, SIZE);
}

/** White slice laid over the drawn one, to make it glow. */
export function addSliceGlow(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const key = canvasTexture(scene, 'season-wheel-glow', SIZE * GLOW_SHARPNESS, (SIZE / 2) * GLOW_SHARPNESS, (c) => {
    c.scale(GLOW_SHARPNESS, GLOW_SHARPNESS);
    c.translate(SIZE / 2, SIZE / 2);
    slicePath(c, INNER);
    const light = c.createRadialGradient(0, -INNER * 0.78, 40, 0, -INNER * 0.78, INNER * 0.45);
    light.addColorStop(0, 'rgba(255,255,255,0.95)');
    light.addColorStop(1, 'rgba(255,255,255,0.15)');
    c.fillStyle = light;
    c.fill();
  });
  dropWithScene(scene, key);
  return scene.add.image(0, 0, key).setOrigin(0.5, 1).setDisplaySize(SIZE, SIZE / 2);
}

/** The pointer above the wheel: a glossy drop; its origin is the middle of the round part (it swings there). */
export function pointerTexture(scene: Phaser.Scene): { key: string; originY: number; tip: number } {
  const r = 38;
  const cy = r + 12;
  const tip = 84; // from the middle of the round part
  const key = canvasTexture(scene, 'season-pointer', POINTER.w, POINTER.h, (c) => {
    c.translate(POINTER.w / 2, cy);
    c.beginPath();
    c.arc(0, 0, r, Math.PI * 0.86, Math.PI * 0.14);
    c.quadraticCurveTo(20, 52, 0, tip);
    c.quadraticCurveTo(-20, 52, -r * Math.cos(Math.PI * 0.14), r * Math.sin(Math.PI * 0.14));
    c.closePath();
    const red = c.createLinearGradient(-r, -r, r, tip);
    red.addColorStop(0, '#f58a68');
    red.addColorStop(1, '#cf4f33');
    c.shadowColor = 'rgba(36,64,30,0.4)';
    c.shadowBlur = 10;
    c.shadowOffsetY = 5;
    c.fillStyle = red;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = UI.inkCss;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.stroke();
    c.fillStyle = '#fff3da';
    c.beginPath();
    c.arc(0, 0, 13, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 4;
    c.stroke();
  });
  return { key, originY: cy / POINTER.h, tip };
}

/** Backdrop of the draw: white, a little darker at the bottom (tinted with the color of the season), with a glow in the middle. */
export function backdropTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'season-backdrop', 512, 512, (c) => {
    const down = c.createLinearGradient(0, 0, 0, 512);
    down.addColorStop(0, '#ffffff');
    down.addColorStop(1, '#e6e6e6');
    c.fillStyle = down;
    c.fillRect(0, 0, 512, 512);
    const glow = c.createRadialGradient(256, 300, 10, 256, 300, 300);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 512, 512);
  });
}
