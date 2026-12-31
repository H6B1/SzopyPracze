import Phaser from 'phaser';
import { PAL, shade } from '../scene/palette';
import { bake, drawBasket, fillOutlined } from './textures';

export const STAR_SIZE = 120;

type G = Phaser.GameObjects.Graphics;

const INK = PAL.outline;
const WASHER = 0xf2f4f1;

/**
 * Co-op station textures. Boxes are drawn like the versus crate: front face, top and right side.
 * `foot` is the point (texture px) that stands on the front middle of the station's cell.
 */
export const COOP_TEX = {
  washer: 'coop-washer',
  readyBasket: 'coop-ready-basket',
  arrow: 'coop-arrow',
  rack: 'coop-rack',
  jacket: 'coop-jacket',
  ice: 'coop-ice',
  bread: 'bread',
  breadTable: 'coop-bread-table',
  star: (on: boolean) => `coop-star-${on ? 'on' : 'off'}`,
} as const;

export const WASHER_SIZE = { w: 130, h: 150, foot: { x: 52, y: 144 }, porthole: { x: 52, y: 98, r: 30 } };
export const ARROW_SIZE = { w: 56, h: 62 };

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

/** A loaf, as the pigeons like it. */
function drawBread(g: G): void {
  g.fillStyle(0xc98a4b, 1).fillRoundedRect(3, 5, 42, 24, 12);
  g.lineStyle(3, INK, 1).strokeRoundedRect(3, 5, 42, 24, 12);
  g.lineStyle(3, 0xf4d9a6, 1).lineBetween(13, 11, 18, 20).lineBetween(22, 10, 27, 20).lineBetween(31, 10, 36, 19);
}

/** Small table with loaves of bread. */
export const BREAD_TABLE_SIZE = { w: 100, h: 100, foot: { x: 40, y: 94 } };

function drawBreadTable(g: G): void {
  for (const x of [8, 64]) fillOutlined(g, [[x, 56], [x + 7, 56], [x + 7, 94], [x, 94]], PAL.woodDark, 2);
  fillOutlined(g, [[84, 40], [90, 40], [90, 78], [84, 78]], PAL.woodDark, 2);
  fillOutlined(g, [[2, 52], [22, 32], [98, 32], [78, 52]], shade(PAL.wood, 1.25));
  fillOutlined(g, [[2, 52], [78, 52], [78, 60], [2, 60]], PAL.wood);
  fillOutlined(g, [[78, 52], [98, 32], [98, 40], [78, 60]], shade(PAL.wood, 0.75));
  for (const [x, y] of [[36, 14], [18, 22]]) {
    g.save();
    g.translateCanvas(x, y);
    drawBread(g);
    g.restore();
  }
}

/** Coat rack: a pole on a round foot with two arms; the jackets hang on it as images of their own. */
export const RACK_SIZE = { w: 110, h: 140, foot: { x: 55, y: 130 }, hooks: [{ x: 24, y: 34 }, { x: 86, y: 34 }, { x: 36, y: 66 }, { x: 74, y: 66 }] };

function drawRack(g: G): void {
  const { foot, hooks } = RACK_SIZE;
  g.fillStyle(PAL.woodDark, 1).fillEllipse(foot.x, foot.y, 54, 14);
  g.lineStyle(3, INK, 1).strokeEllipse(foot.x, foot.y, 54, 14);
  fillOutlined(g, [[foot.x - 5, 12], [foot.x + 5, 12], [foot.x + 5, foot.y], [foot.x - 5, foot.y]], PAL.wood);
  fillOutlined(g, [[hooks[0].x - 6, 22], [hooks[1].x + 6, 22], [hooks[1].x + 6, 31], [hooks[0].x - 6, 31]], PAL.wood);
  g.fillStyle(PAL.mustard, 1).fillCircle(foot.x, 10, 7);
  g.lineStyle(3, INK, 1).strokeCircle(foot.x, 10, 7);
}

/** A puffy jacket on its hook (top center), white so it can be tinted with the player's color. */
function drawJacket(g: G): void {
  fillOutlined(g, [[14, 8], [3, 18], [2, 50], [13, 52], [16, 26]], 0xe6e6e6);
  fillOutlined(g, [[40, 8], [51, 18], [52, 50], [41, 52], [38, 26]], 0xe6e6e6);
  fillOutlined(g, [[16, 6], [38, 6], [43, 14], [43, 62], [11, 62], [11, 14]], 0xffffff);
  g.lineStyle(2, INK, 0.45);
  for (const y of [26, 38, 50]) g.lineBetween(12, y, 42, y);
  g.lineStyle(3, INK, 1).lineBetween(27, 14, 27, 62);
  g.fillStyle(0xffffff, 1).fillEllipse(27, 9, 30, 12);
  g.lineStyle(3, INK, 1).strokeEllipse(27, 9, 30, 12);
}

/** Block of ice around a frozen raccoon (feet at the bottom center). */
const ICE = { w: 112, h: 138 };

function drawIce(g: G): void {
  const shape = [[14, 28], [34, 8], [78, 4], [100, 24], [108, 70], [104, 128], [84, 134], [24, 134], [6, 126], [4, 66]].map(([x, y]) => new Phaser.Math.Vector2(x, y));
  g.fillStyle(0xa8e2fb, 0.5).fillPoints(shape, true);
  g.lineStyle(4, 0x4f9ad0, 0.95).strokePoints(shape, true);
  g.fillStyle(0xffffff, 0.75).fillTriangle(16, 34, 34, 16, 20, 66).fillTriangle(94, 84, 98, 118, 86, 122);
  g.lineStyle(3, 0xffffff, 0.9).lineBetween(78, 12, 90, 28).lineBetween(90, 28, 86, 44).lineBetween(14, 92, 26, 108);
}

/** Arrow pointing down, white so it can be tinted with the player's color. */
function drawArrow(g: G): void {
  fillOutlined(g, [[16, 4], [40, 4], [40, 30], [52, 30], [28, 58], [4, 30], [16, 30]], 0xffffff, 4);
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
  bake(scene, COOP_TEX.readyBasket, 110, 80, (g) => drawBasket(g, 0xe8cf8a, 'ready'));
  bake(scene, COOP_TEX.rack, RACK_SIZE.w, RACK_SIZE.h, drawRack);
  bake(scene, COOP_TEX.jacket, 54, 66, drawJacket);
  bake(scene, COOP_TEX.bread, 48, 34, drawBread);
  bake(scene, COOP_TEX.breadTable, BREAD_TABLE_SIZE.w, BREAD_TABLE_SIZE.h, drawBreadTable);
  bake(scene, COOP_TEX.ice, ICE.w, ICE.h, drawIce);
  bake(scene, COOP_TEX.arrow, ARROW_SIZE.w, ARROW_SIZE.h, drawArrow);
}
