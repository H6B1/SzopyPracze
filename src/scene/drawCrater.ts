import Phaser from 'phaser';
import { PAL, shade } from './palette';
import { line, poly, type Pt } from './shapes';

type G = Phaser.GameObjects.Graphics;

const SOIL = 0x8a5a36;

/** A huge hole in the ground with a thrown-up rim and what is left of the house in and around it. */
export function drawCrater(g: G, x: number, y: number, rx: number, ry: number): void {
  const ring = (kx: number, ky: number, dy: number, ragged: number): Pt[] =>
    Array.from({ length: 28 }, (_, i): Pt => {
      const a = (i / 28) * Math.PI * 2;
      const k = 1 + (i % 2 ? ragged : -ragged) * (0.6 + 0.4 * Math.sin(i * 3.7));
      return [x + Math.cos(a) * rx * kx * k, y + dy + Math.sin(a) * ry * ky * k];
    });
  poly(g, ring(1.14, 1.22, 0, 0.07), shade(SOIL, 0.9), PAL.outline, 4); // thrown-up earth
  poly(g, ring(0.94, 0.94, 2, 0.04), SOIL, PAL.outline, 3);
  poly(g, ring(0.76, 0.7, 8, 0.03), shade(SOIL, 0.55), null);
  poly(g, ring(0.52, 0.46, 13, 0.03), shade(SOIL, 0.32), null);
  poly(g, ring(0.26, 0.24, 15, 0.05), 0x1d1712, null); // nobody knows how deep
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const k = 1.05 + (i % 3) * 0.13;
    const px = x + Math.cos(a) * rx * k;
    const py = y + Math.sin(a) * ry * k * 1.05;
    if (i % 4 === 0) {
      line(g, px - 16, py + 5, px + 18, py - 9, 10, PAL.outline);
      line(g, px - 15, py + 5, px + 17, py - 9, 6, PAL.wood);
    } else {
      poly(g, [[px - 11, py + 4], [px - 3, py - 9], [px + 11, py - 2], [px + 6, py + 7]], [0xf4e4b8, 0xc4553a, shade(SOIL, 1.1)][i % 3], PAL.outline, 2);
    }
  }
}
