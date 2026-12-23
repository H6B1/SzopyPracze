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
  bake(scene, COOP_TEX.arrow, ARROW_SIZE.w, ARROW_SIZE.h, drawArrow);
}
