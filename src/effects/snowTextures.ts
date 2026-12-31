import Phaser from 'phaser';
import { Rng } from '../core/rng';
import { bake } from '../game/textures';

type G = Phaser.GameObjects.Graphics;
/** A round lump of snow: x, y, radius. */
type Lump = readonly [number, number, number];

const EDGE = 0x6f8fa6;
const SHADE = 0xcfdfea;
const SNOW = 0xffffff;

export const SNOW_TEX = {
  wave: (frame: number) => `snow-wave-${frame}`,
  clod: 'snow-clod',
  bank: 'snow-bank',
} as const;

export const WAVE_FRAMES = 3;
/** The wave comes off the blade at its bottom right corner. */
export const WAVE_W = 300;
export const WAVE_H = 220;
export const BANK_W = 260;
export const BANK_H = 56;

/** Lumps melted into one shape: a common outline, shaded below and white on top. */
function drawLumps(g: G, lumps: Lump[]): void {
  g.fillStyle(EDGE, 1);
  for (const [x, y, r] of lumps) g.fillCircle(x, y, r + 3);
  g.fillStyle(SHADE, 1);
  for (const [x, y, r] of lumps) g.fillCircle(x, y, r);
  g.fillStyle(SNOW, 1);
  for (const [x, y, r] of lumps) g.fillCircle(x - r * 0.08, y - r * 0.2, r * 0.8);
}

/** From the blade up over the curb, curling back at the top. */
const WAVE: Lump[] = [
  [276, 198, 18], [262, 178, 24], [246, 154, 28], [226, 128, 31], [202, 102, 33], [172, 80, 34], [138, 66, 32], [104, 64, 27], [76, 74, 21], [56, 90, 15],
  [236, 188, 22], [208, 164, 28], [180, 136, 28], [150, 112, 24], [196, 194, 20], [160, 178, 20],
];

/** Call once from the boot scene. */
export function createSnowTextures(scene: Phaser.Scene): void {
  for (let frame = 0; frame < WAVE_FRAMES; frame++) {
    const rng = new Rng(77 + frame);
    const shake = () => rng.range(-5, 5);
    bake(scene, SNOW_TEX.wave(frame), WAVE_W, WAVE_H, (g) => {
      drawLumps(g, WAVE.map(([x, y, r], i): Lump => (i === 0 ? [x, y, r] : [x + shake(), y + shake(), r + shake() * 0.5])));
      // strokes along the way the snow is thrown
      g.lineStyle(4, EDGE, 0.45);
      for (const inset of [0, 22]) g.beginPath().arc(150 + inset, 196, 100 - inset * 0.8, -Math.PI * 0.62, -Math.PI * 0.12).strokePath();
      // loose bits off the crest
      drawLumps(g, [[30 + shake(), 112 + shake(), 9], [44 + shake(), 50 + shake(), 8], [92 + shake(), 22 + shake(), 9], [16 + shake(), 146 + shake(), 6]]);
    });
  }
  bake(scene, SNOW_TEX.clod, 50, 42, (g) => drawLumps(g, [[17, 24, 13], [32, 21, 14], [24, 15, 10]]));
  bake(scene, SNOW_TEX.bank, BANK_W, BANK_H, (g) => {
    const rng = new Rng(91);
    drawLumps(g, Array.from({ length: 11 }, (_, i): Lump => [22 + i * 21.5, 34 + rng.range(-3, 3), rng.range(14, 21)]));
    g.fillStyle(SHADE, 1);
    for (let i = 0; i < 6; i++) g.fillEllipse(34 + i * 38, 42, 26, 5);
  });
}
