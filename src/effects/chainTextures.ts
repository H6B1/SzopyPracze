import Phaser from 'phaser';
import { bake, drawStar } from '../game/textures';
import { drawRaccoon, RACCOON_H, RACCOON_W } from '../game/raccoons';
import { CELL_H, CELL_W, DEPTH_DX_PER_DY } from '../scene/layout';
import { PAL, shade } from '../scene/palette';
import { line, poly, type Pt } from '../scene/shapes';

type G = Phaser.GameObjects.Graphics;

export const CHAIN_TEX = {
  hole: 'chain-hole',
  manure: 'chain-manure',
  seeds: 'chain-seeds',
  wet: 'chain-wet',
  grass: 'chain-tall-grass',
  clod: 'chain-clod',
  star: 'chain-star',
  dog: (look: number) => `chain-dog-${look % DOG_COATS.length}`,
  gorilla: 'chain-gorilla',
  gardener: 'chain-gardener',
  cow: (look: number) => `chain-cow-${look % COW_SPOTS.length}`,
  ufo: 'chain-ufo',
  debris: 'chain-debris',
  damage: 'chain-damage',
} as const;

const INK = PAL.outline;
const SOIL = 0x8a5a36;
const SHEAR = CELL_H * DEPTH_DX_PER_DY;
/** A picture lying on one cell of the lawn, centred on the cell. */
export const DECAL = { w: CELL_W + SHEAR, h: CELL_H };
const GRASS = { w: 124, h: 150 };
const DOG = { w: 84, h: 66 };
const GORILLA = { w: 136, h: 136 };
const COW = { w: 126, h: 96 };
const UFO = { w: 200, h: 110 };
const GARDENER_SCALE = 1.05;
const DOG_COATS = [0xd99a52, 0xf2efe6, 0x8a6a52, 0x5a5a62, 0xe8c58a];
const COW_SPOTS = [0x39383c, 0x9a6b45, 0x2f4a5a];

function disc(g: G, x: number, y: number, r: number, fill: number, lw = 3): void {
  g.fillStyle(fill, 1).fillCircle(x, y, r);
  if (lw) g.lineStyle(lw, INK, 1).strokeCircle(x, y, r);
}

function oval(g: G, x: number, y: number, w: number, h: number, fill: number, lw = 3): void {
  g.fillStyle(fill, 1).fillEllipse(x, y, w, h);
  if (lw) g.lineStyle(lw, INK, 1).strokeEllipse(x, y, w, h);
}

/** The patch of a cell, shrunk toward its middle. */
function patch(g: G, fill: number, k: number, alpha = 1): void {
  const pts: Pt[] = [[SHEAR, 0], [SHEAR + CELL_W, 0], [CELL_W, CELL_H], [0, CELL_H]];
  const cx = DECAL.w / 2;
  const cy = DECAL.h / 2;
  poly(g, pts.map(([x, y]): Pt => [cx + (x - cx) * k, cy + (y - cy) * k]), fill, null, 0, alpha);
}

/** A point of the cell: u across, v from the back to the front (0..1). */
const inCell = (u: number, v: number): Pt => [(1 - v) * SHEAR + u * CELL_W, v * CELL_H];

function drawHole(g: G): void {
  patch(g, shade(SOIL, 1.15), 0.86, 0.75);
  oval(g, DECAL.w / 2, DECAL.h / 2 + 4, 62, 30, shade(SOIL, 0.55));
  oval(g, DECAL.w / 2, DECAL.h / 2 + 8, 44, 17, shade(SOIL, 0.38), 0);
  for (const [u, v, r] of [[0.18, 0.72, 11], [0.3, 0.84, 7], [0.78, 0.3, 9], [0.86, 0.46, 6], [0.62, 0.86, 8]]) {
    const [x, y] = inCell(u, v);
    disc(g, x, y, r, SOIL, 2);
  }
}

function clod(g: G, x: number, y: number, r: number): void {
  disc(g, x - r * 0.6, y + r * 0.2, r * 0.7, 0x6b4526, 2);
  disc(g, x + r * 0.6, y + r * 0.25, r * 0.65, 0x6b4526, 2);
  disc(g, x, y - r * 0.2, r * 0.85, 0x7d5230, 2);
}

function drawManure(g: G): void {
  patch(g, 0x6b4526, 0.88, 0.8);
  for (const [u, v, r] of [[0.3, 0.3, 9], [0.7, 0.4, 11], [0.45, 0.65, 13], [0.15, 0.75, 7], [0.82, 0.78, 8]]) {
    const [x, y] = inCell(u, v);
    clod(g, x, y, r);
  }
}

function drawSoil(g: G, wet: boolean): void {
  patch(g, wet ? shade(SOIL, 0.6) : SOIL, 0.9);
  for (let row = 0; row < 3; row++) {
    const v = 0.24 + row * 0.26;
    const [ax, ay] = inCell(0.1, v);
    const [bx, by] = inCell(0.9, v);
    line(g, ax, ay + 4, bx, by + 4, 5, shade(SOIL, wet ? 0.4 : 0.72));
    for (let k = 0; k < 5; k++) {
      const [x, y] = inCell(0.16 + k * 0.17, v);
      if (wet) line(g, x, y + 1, x + 2, y - 6, 3, 0x8fc456);
      else disc(g, x, y - 1, 3.5, 0xf6d55c, 1.5);
    }
  }
  if (wet) for (const [u, v] of [[0.3, 0.4], [0.66, 0.68], [0.75, 0.2]]) oval(g, ...inCell(u, v), 18, 7, 0x9fd4f0, 0);
}

function drawTallGrass(g: G): void {
  const base = GRASS.h - 4;
  const blades = 17;
  // back row darker, front row lighter
  for (const [color, lift, count] of [[0x5f8f2c, 8, blades], [0x86b83c, 0, blades - 4]]) {
    for (let i = 0; i < count; i++) {
      const x = 10 + ((i + 0.5) / count) * (GRASS.w - 20);
      const h = 92 + ((i * 37) % 47) - lift * 2;
      const lean = ((i * 53) % 29) - 14;
      poly(g, [[x - 8, base - lift], [x + lean * 0.5 - 4, base - h * 0.55], [x + lean, base - h], [x + lean * 0.5 + 5, base - h * 0.5], [x + 8, base - lift]], color, INK, 2);
    }
  }
}

function drawDog(g: G, coat: number): void {
  const ear = shade(coat, 0.65);
  line(g, 20, 34, 8, 18, 8, INK);
  line(g, 20, 34, 9, 19, 4, coat);
  for (const x of [22, 34, 48, 58]) oval(g, x, 56, 10, 16, shade(coat, 0.85));
  oval(g, 38, 42, 46, 28, coat);
  disc(g, 60, 28, 17, coat);
  oval(g, 70, 33, 20, 14, shade(coat, 1.15));
  disc(g, 78, 31, 4, INK, 0);
  disc(g, 62, 23, 3.5, INK, 0);
  oval(g, 50, 24, 11, 25, ear);
  oval(g, 72, 42, 7, 10, 0xf2a6b8, 2); // tongue
  line(g, 48, 37, 62, 44, 5, PAL.coral); // collar
}

function drawGorilla(g: G): void {
  const fur = 0x4a4852;
  const skin = 0x8d8a96;
  for (const x of [44, 92]) oval(g, x, 118, 34, 30, fur);
  oval(g, 68, 82, 84, 76, fur);
  for (const x of [22, 114]) {
    oval(g, x, 90, 30, 66, fur);
    oval(g, x, 122, 32, 22, skin);
  }
  oval(g, 68, 88, 50, 40, skin);
  disc(g, 68, 40, 32, fur);
  for (const x of [36, 100]) disc(g, x, 40, 9, skin);
  oval(g, 68, 48, 44, 34, skin);
  for (const x of [58, 78]) {
    disc(g, x, 37, 7, 0xffffff, 2);
    disc(g, x, 38, 3, INK, 0);
  }
  line(g, 48, 28, 64, 33, 5, INK);
  line(g, 88, 28, 72, 33, 5, INK);
  oval(g, 68, 56, 22, 12, 0x3a2430); // a big roaring mouth
  for (const x of [63, 73]) poly(g, [[x - 3, 51], [x + 3, 51], [x, 56]], 0xffffff, null);
}

function drawCow(g: G, spots: number): void {
  const hide = 0xfbf7ee;
  line(g, 18, 40, 7, 68, 4, INK);
  disc(g, 7, 70, 5, spots, 2);
  for (const x of [26, 40, 66, 80]) {
    oval(g, x, 78, 11, 30, hide);
    oval(g, x, 91, 12, 8, INK, 0);
  }
  oval(g, 53, 52, 76, 46, hide);
  oval(g, 42, 44, 24, 17, spots, 0);
  oval(g, 66, 62, 20, 14, spots, 0);
  oval(g, 52, 72, 22, 14, 0xf2a6b8); // udder
  disc(g, 94, 36, 20, hide);
  for (const [a, b] of [[80, 14], [108, 14]]) line(g, a < 94 ? 84 : 104, 22, a, b, 6, 0xe0b04a);
  for (const x of [75, 113]) oval(g, x, 30, 16, 9, spots, 2);
  oval(g, 97, 47, 28, 19, 0xf2a6b8);
  for (const x of [91, 103]) disc(g, x, 47, 2.5, INK, 0);
  for (const x of [87, 101]) disc(g, x, 31, 3.5, INK, 0);
}

function drawGardener(g: G): void {
  drawRaccoon(g, { fur: 0xa79c90, outfit: 'overalls', outfitColor: 0x5f86b8, hat: 'straw', hatColor: PAL.mustard, accessory: 'mustache' }, GARDENER_SCALE);
  const w = RACCOON_W * GARDENER_SCALE;
  const h = RACCOON_H * GARDENER_SCALE;
  // the rake
  line(g, w - 12, h - 4, w - 6, h * 0.34, 6, INK);
  line(g, w - 12, h - 4, w - 6, h * 0.34, 3, PAL.wood);
  line(g, w - 20, h * 0.34, w + 6, h * 0.34, 6, INK);
  for (let k = 0; k < 4; k++) line(g, w - 17 + k * 7, h * 0.34, w - 17 + k * 7, h * 0.34 + 9, 3, INK);
}

function drawUfo(g: G): void {
  oval(g, 100, 46, 76, 68, 0xcfe9ee, 4);
  disc(g, 100, 40, 17, 0x9fca5a); // the pilot
  for (const x of [93, 107]) oval(g, x, 38, 9, 13, INK, 0);
  oval(g, 100, 68, 190, 48, 0xb4bec6, 4);
  oval(g, 100, 62, 116, 22, 0xd9dfe4, 2);
  for (let i = 0; i < 5; i++) disc(g, 36 + i * 32, 74 + (i === 2 ? 8 : i % 4 === 0 ? 0 : 5), 7, i % 2 ? PAL.coral : 0xf6d55c, 2);
  oval(g, 100, 94, 60, 16, 0x8d96a0);
}

/** Splintered boards and tiles. */
function drawDebris(g: G): void {
  poly(g, [[6, 30], [34, 12], [40, 20], [14, 38]], PAL.wood);
  poly(g, [[30, 34], [54, 28], [56, 40], [34, 44]], 0xc4553a);
  poly(g, [[20, 40], [28, 26], [36, 42]], 0xf4e4b8);
}

/** A scorched hole in a house. */
function drawDamage(g: G, r: number): void {
  const jagged = (k: number): Pt[] => Array.from({ length: 16 }, (_, i): Pt => {
    const a = (i / 16) * Math.PI * 2;
    const reach = r * k * (i % 2 ? 0.66 : 1) * (1 + 0.12 * Math.sin(i * 2.7));
    return [r * 1.4 + Math.cos(a) * reach * 1.25, r * 1.2 + Math.sin(a) * reach];
  });
  poly(g, jagged(1.1), 0x5a4638, null, 0, 0.75);
  poly(g, jagged(0.8), PAL.coral, null);
  poly(g, jagged(0.66), 0x2a2320, INK, 2);
  for (const [a, len] of [[0.4, 1.5], [2.5, 1.4], [4.1, 1.3]]) {
    line(g, r * 1.4 + Math.cos(a) * r * 0.7, r * 1.2 + Math.sin(a) * r * 0.6, r * 1.4 + Math.cos(a) * r * len, r * 1.2 + Math.sin(a) * r * len * 0.85, 3, INK);
  }
  line(g, r * 0.9, r * 1.1, r * 1.9, r * 1.5, 7, PAL.woodDark); // a broken beam across
}

/** Call once from the boot scene. `damageR`: radius of the hole the laser leaves. */
export function createChainTextures(scene: Phaser.Scene, damageR: number): void {
  bake(scene, CHAIN_TEX.hole, DECAL.w, DECAL.h, drawHole);
  bake(scene, CHAIN_TEX.manure, DECAL.w, DECAL.h, drawManure);
  bake(scene, CHAIN_TEX.seeds, DECAL.w, DECAL.h, (g) => drawSoil(g, false));
  bake(scene, CHAIN_TEX.wet, DECAL.w, DECAL.h, (g) => drawSoil(g, true));
  bake(scene, CHAIN_TEX.grass, GRASS.w, GRASS.h, drawTallGrass);
  bake(scene, CHAIN_TEX.clod, 34, 30, (g) => clod(g, 17, 15, 12));
  bake(scene, CHAIN_TEX.star, 24, 24, (g) => {
    g.fillStyle(0xf6d55c, 1).lineStyle(2, INK, 1);
    drawStar(g, 12, 12, 11, 5);
  });
  DOG_COATS.forEach((coat, i) => bake(scene, CHAIN_TEX.dog(i), DOG.w, DOG.h, (g) => drawDog(g, coat)));
  bake(scene, CHAIN_TEX.gorilla, GORILLA.w, GORILLA.h, drawGorilla);
  bake(scene, CHAIN_TEX.gardener, RACCOON_W * GARDENER_SCALE + 10, RACCOON_H * GARDENER_SCALE, drawGardener);
  COW_SPOTS.forEach((spots, i) => bake(scene, CHAIN_TEX.cow(i), COW.w, COW.h, (g) => drawCow(g, spots)));
  bake(scene, CHAIN_TEX.ufo, UFO.w, UFO.h, drawUfo);
  bake(scene, CHAIN_TEX.debris, 62, 50, drawDebris);
  bake(scene, CHAIN_TEX.damage, damageR * 2.8, damageR * 2.4, (g) => drawDamage(g, damageR));
}
