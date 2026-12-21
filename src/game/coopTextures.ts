import Phaser from 'phaser';
import { type ClothesType } from '../config';
import { PAL, shade } from '../scene/palette';
import { bake, CLOTHES_COLORS, drawBasket, fillOutlined } from './textures';

export const STAR_SIZE = 120;

type G = Phaser.GameObjects.Graphics;

const INK = PAL.outline;
const DETERGENT = 0x6fb6ea;
const WASHER = 0xf2f4f1;

/**
 * Co-op station textures. Boxes are drawn like the versus crate: front face, top and right side.
 * `foot` is the point (texture px) that stands on the front middle of the station's cell.
 */
export const COOP_TEX = {
  washer: 'coop-washer',
  cabinet: 'coop-cabinet',
  table: 'coop-table',
  readyBasket: 'coop-ready-basket',
  detergent: 'coop-detergent',
  folded: (type: ClothesType) => `coop-folded-${type}`,
  star: (on: boolean) => `coop-star-${on ? 'on' : 'off'}`,
} as const;

export const WASHER_SIZE = { w: 130, h: 150, foot: { x: 52, y: 144 }, porthole: { x: 52, y: 98, r: 30 } };
export const CABINET_SIZE = { w: 130, h: 150, foot: { x: 52, y: 144 } };
export const TABLE_SIZE = { w: 150, h: 120, foot: { x: 62, y: 114 }, top: { x: 75, y: 36 } };
export const FOLDED_SIZE = { w: 56, h: 34 };

/** Front-loading washing machine with a porthole (its content is drawn by the view on top). */
function drawWasher(g: G): void {
  const { foot, porthole: p } = WASHER_SIZE;
  const l = 6;
  const r = foot.x * 2 - l;
  const top = 40;
  fillOutlined(g, [[l, top], [r, top], [r, foot.y], [l, foot.y]], WASHER);
  fillOutlined(g, [[l, top], [l + 24, top - 30], [r + 24, top - 30], [r, top]], shade(WASHER, 1.04)); // top
  fillOutlined(g, [[r, top], [r + 24, top - 30], [r + 24, foot.y - 30], [r, foot.y]], shade(WASHER, 0.8)); // side
  // control panel: a detergent drawer and a knob
  g.lineStyle(3, INK, 1).lineBetween(l, top + 22, r, top + 22);
  fillOutlined(g, [[l + 8, top + 5], [l + 40, top + 5], [l + 40, top + 17], [l + 8, top + 17]], shade(WASHER, 0.9), 2);
  g.fillStyle(PAL.teal, 1).fillCircle(r - 18, top + 11, 7);
  g.lineStyle(2, INK, 1).strokeCircle(r - 18, top + 11, 7);
  // porthole: steel ring and dark glass
  g.fillStyle(0xb4bec6, 1).fillCircle(p.x, p.y, p.r + 6);
  g.lineStyle(3, INK, 1).strokeCircle(p.x, p.y, p.r + 6);
  g.fillStyle(0x34505f, 1).fillCircle(p.x, p.y, p.r - 2);
  g.lineStyle(3, INK, 1).strokeCircle(p.x, p.y, p.r - 2);
  g.fillStyle(0xffffff, 0.25).fillEllipse(p.x - 10, p.y - 12, 16, 9);
  // feet
  g.fillStyle(INK, 1).fillRect(l + 6, foot.y, 12, 5).fillRect(r - 18, foot.y, 12, 5);
}

/** Detergent bottle (the cabinet shows one, a raccoon carries one). */
function drawBottle(g: G, x: number, y: number, s: number): void {
  // (x, y) = bottom center
  fillOutlined(g, [[x - 14 * s, y], [x + 14 * s, y], [x + 14 * s, y - 34 * s], [x + 6 * s, y - 42 * s], [x - 6 * s, y - 42 * s], [x - 14 * s, y - 34 * s]], DETERGENT, 3 * s);
  fillOutlined(g, [[x - 6 * s, y - 42 * s], [x + 6 * s, y - 42 * s], [x + 6 * s, y - 50 * s], [x - 6 * s, y - 50 * s]], PAL.coral, 2 * s);
  g.fillStyle(0xffffff, 1).fillRoundedRect(x - 10 * s, y - 28 * s, 20 * s, 16 * s, 3 * s);
  g.lineStyle(2 * s, DETERGENT, 1).strokeCircle(x - 3 * s, y - 21 * s, 3.5 * s).strokeCircle(x + 4 * s, y - 18 * s, 2.5 * s);
}

/** Small wooden cupboard with detergent bottles on top. */
function drawCabinet(g: G): void {
  const { foot } = CABINET_SIZE;
  const l = 8;
  const r = foot.x * 2 - l;
  const top = 64;
  const wood = PAL.wood;
  fillOutlined(g, [[l, top], [r, top], [r, foot.y], [l, foot.y]], wood);
  fillOutlined(g, [[l, top], [l + 24, top - 30], [r + 24, top - 30], [r, top]], shade(wood, 1.25));
  fillOutlined(g, [[r, top], [r + 24, top - 30], [r + 24, foot.y - 30], [r, foot.y]], shade(wood, 0.7));
  // two doors with knobs
  g.lineStyle(3, PAL.woodDark, 1).lineBetween(foot.x, top + 8, foot.x, foot.y - 8);
  g.strokeRect(l + 8, top + 8, foot.x - l - 12, foot.y - top - 16).strokeRect(foot.x + 4, top + 8, r - foot.x - 12, foot.y - top - 16);
  g.fillStyle(PAL.mustard, 1).fillCircle(foot.x - 10, (top + foot.y) / 2, 5).fillCircle(foot.x + 10, (top + foot.y) / 2, 5);
  // bottles standing on the top
  drawBottle(g, l + 40, top - 10, 0.95);
  drawBottle(g, l + 74, top - 18, 0.8);
}

/** Wooden table (the clothes are folded on its top). */
function drawTable(g: G): void {
  const { foot } = TABLE_SIZE;
  const l = 8;
  const r = foot.x * 2 - l;
  const front = 46;
  const d = { x: 26, y: -30 };
  const wood = shade(PAL.wood, 1.12);
  // back legs, then the top, then the front legs
  g.fillStyle(PAL.woodDark, 1).fillRect(l + d.x + 4, front + d.y, 8, foot.y - front - 6).fillRect(r + d.x - 12, front + d.y, 8, foot.y - front - 6);
  fillOutlined(g, [[l, front], [l + d.x, front + d.y], [r + d.x, front + d.y], [r, front]], wood);
  fillOutlined(g, [[l, front], [r, front], [r, front + 10], [l, front + 10]], shade(wood, 0.8));
  fillOutlined(g, [[l + 4, front + 10], [l + 14, front + 10], [l + 14, foot.y], [l + 4, foot.y]], PAL.woodDark, 2);
  fillOutlined(g, [[r - 14, front + 10], [r - 4, front + 10], [r - 4, foot.y], [r - 14, foot.y]], PAL.woodDark, 2);
  fillOutlined(g, [[r, front], [r + d.x, front + d.y], [r + d.x, front + d.y + 10], [r, front + 10]], shade(wood, 0.65), 2);
}

/** A neatly folded piece of clothing: a flat stack in its color with a fold line. */
function drawFolded(g: G, type: ClothesType): void {
  const { w, h } = FOLDED_SIZE;
  const color = CLOTHES_COLORS[type];
  fillOutlined(g, [[4, h - 16], [w - 4, h - 16], [w - 4, h - 4], [4, h - 4]], shade(color, 0.85), 2.5);
  fillOutlined(g, [[8, 8], [w - 8, 8], [w - 4, h - 16], [4, h - 16]], color, 2.5);
  g.lineStyle(2, shade(color, 0.7), 1).lineBetween(w / 2, 10, w / 2, h - 18);
  if (type === 'shirt') {
    g.fillStyle(0xffffff, 0.9).fillTriangle(w / 2 - 7, 8, w / 2 + 7, 8, w / 2, 15);
  }
}

/** Big result star: mustard when earned, pale when not. */
function drawResultStar(g: G, on: boolean): void {
  const c = STAR_SIZE / 2;
  const pts: number[][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? c * 0.42 : c - 6;
    pts.push([c + Math.cos(a) * r, c + 4 + Math.sin(a) * r]);
  }
  fillOutlined(g, pts, on ? PAL.mustard : 0xe9e2cf, 5);
  if (on) g.fillStyle(0xffffff, 0.5).fillEllipse(c - 14, c - 8, 14, 22);
}

export function createCoopTextures(scene: Phaser.Scene): void {
  for (const on of [true, false]) bake(scene, COOP_TEX.star(on), STAR_SIZE, STAR_SIZE, (g) => drawResultStar(g, on));
  bake(scene, COOP_TEX.washer, WASHER_SIZE.w, WASHER_SIZE.h, drawWasher);
  bake(scene, COOP_TEX.cabinet, CABINET_SIZE.w, CABINET_SIZE.h, drawCabinet);
  bake(scene, COOP_TEX.table, TABLE_SIZE.w, TABLE_SIZE.h, drawTable);
  bake(scene, COOP_TEX.readyBasket, 110, 80, (g) => drawBasket(g, 0xe8cf8a, 'ready'));
  bake(scene, COOP_TEX.detergent, 36, 56, (g) => drawBottle(g, 18, 54, 1));
  for (const type of Object.keys(CLOTHES_COLORS) as ClothesType[]) bake(scene, COOP_TEX.folded(type), FOLDED_SIZE.w, FOLDED_SIZE.h, (g) => drawFolded(g, type));
}
