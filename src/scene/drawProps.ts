import Phaser from 'phaser';
import { Rng } from '../core/rng';
import type { Point } from './gardenGrid';
import { PAL, shade } from './palette';
import { LOOK } from './season';
import { box, line, poly } from './shapes';
import type { TreeKind } from './yardStyle';

type G = Phaser.GameObjects.Graphics;

/** Round bush: soft ground shadow, dark base, lit top-left highlight. */
export function drawBush(g: G, x: number, y: number, r: number): void {
  g.fillStyle(PAL.outline, 0.3).fillEllipse(x + r * 0.5, y + 4, r * 2.6, r * 0.7);
  const dark = shade(PAL.grassDark, 1.1);
  const mid = shade(PAL.hillNearLine, 1.15);
  const light = shade(PAL.hillMid, 1.0);
  for (const [dx, dy, rr] of [[-r * 0.6, -r * 0.3, r * 0.75], [r * 0.6, -r * 0.3, r * 0.75], [0, -r * 0.7, r * 0.85]] as const) {
    g.fillStyle(dark, 1).fillCircle(x + dx, y + dy, rr);
    g.lineStyle(3, PAL.outline, 1).strokeCircle(x + dx, y + dy, rr);
  }
  for (const [dx, dy, rr] of [[-r * 0.6, -r * 0.35, r * 0.6], [r * 0.6, -r * 0.35, r * 0.6], [0, -r * 0.8, r * 0.7]] as const) {
    g.fillStyle(mid, 1).fillCircle(x + dx - 3, y + dy - 3, rr);
  }
  g.fillStyle(light, 1).fillCircle(x - r * 0.35, y - r * 0.95, r * 0.32);
  g.fillStyle(0xffffff, 0.25).fillCircle(x - r * 0.45, y - r * 1.05, r * 0.14);
  if (LOOK.snow) snowCap(g, x, y - r * 1.4, r * 1.3);
}

/** A lump of snow resting on top of something, `w` wide, its top around (x, y). */
export function snowCap(g: G, x: number, y: number, w: number): void {
  g.fillStyle(0xffffff, 1).fillEllipse(x, y, w, w * 0.34);
  g.fillEllipse(x - w * 0.28, y + w * 0.08, w * 0.5, w * 0.24);
  g.fillEllipse(x + w * 0.3, y + w * 0.1, w * 0.45, w * 0.22);
}

export const STEEL = 0xb4bec6;

/** Metal clothesline pole: a steel tube with a lit left edge, a ball cap and a concrete foot. */
export function drawPole(g: G, x: number, topY: number, bottomY: number): void {
  g.fillStyle(PAL.outline, 0.3).fillEllipse(x + 26, bottomY, 70, 16);
  const w = 12;
  box(g, x - w / 2, topY, w, bottomY - topY, STEEL, PAL.outline, 3);
  g.fillStyle(0xf2f6f8, 1).fillRect(x - w / 2 + 2, topY + 2, 3, bottomY - topY - 4);
  g.fillStyle(shade(STEEL, 0.7), 1).fillRect(x + 1, topY + 2, w / 2 - 3, bottomY - topY - 4);
  g.fillStyle(STEEL, 1).fillCircle(x, topY - 3, 8); // ball cap
  g.lineStyle(3, PAL.outline, 1).strokeCircle(x, topY - 3, 8);
  g.fillStyle(0xffffff, 0.8).fillCircle(x - 3, topY - 6, 2.5);
  box(g, x - 13, bottomY - 8, 26, 10, shade(PAL.sidewalk, 0.9), PAL.outline, 3); // concrete foot
}

/** Crank on a pole of the drying line that unrolls the cover: a small wheel with a handle. */
export function drawCrank(g: G, x: number, y: number): void {
  g.fillStyle(PAL.wood, 1).fillCircle(x, y, 13);
  g.lineStyle(3, PAL.outline, 1).strokeCircle(x, y, 13);
  g.lineStyle(7, PAL.outline, 1).lineBetween(x, y, x + 17, y + 13);
  g.lineStyle(3, STEEL, 1).lineBetween(x, y, x + 17, y + 13);
  g.fillStyle(PAL.coral, 1).fillCircle(x + 18, y + 14, 6);
  g.lineStyle(3, PAL.outline, 1).strokeCircle(x + 18, y + 14, 6);
  g.fillStyle(PAL.outline, 1).fillCircle(x, y, 3.5);
}

/** Steel wire along a list of points: dark body with a thin light shine. */
export function drawWire(g: G, points: Point[]): void {
  for (const [width, color] of [[5, PAL.outline], [3, shade(STEEL, 0.85)], [1, 0xf2f6f8]] as const) {
    g.lineStyle(width, color, 1);
    g.beginPath();
    points.forEach((p, k) => (k === 0 ? g.moveTo(p.x, p.y - (width === 1 ? 1 : 0)) : g.lineTo(p.x, p.y - (width === 1 ? 1 : 0))));
    g.strokePath();
  }
}

/** A clothespin: two prongs, a darker one in shadow. */
export function drawPeg(g: G, x: number, y: number): void {
  g.fillStyle(PAL.outline, 0.25).fillEllipse(x + 8, y + 24, 22, 6);
  box(g, x - 6, y - 4, 7, 24, PAL.coral, PAL.outline, 2);
  box(g, x + 1, y - 4, 7, 24, shade(PAL.coral, 0.72), PAL.outline, 2);
}

export const FENCE_HEIGHT = 50;
const POST_W = 9;
const RAIL_HEIGHTS = [38, 18]; // rail centers above the ground
const RAIL_THICKNESS = 7;

/** Slim post with a lit left edge, shaded right edge and grass tufts at its foot. */
function drawPost(g: G, x: number, y: number, height = FENCE_HEIGHT, width = POST_W): void {
  g.fillStyle(PAL.outline, 0.2).fillEllipse(x + 8, y + 2, 22, 6);
  poly(g, [[x - width / 2, y], [x - width / 2, y - height + 4], [x, y - height], [x + width / 2, y - height + 4], [x + width / 2, y]], PAL.wood, PAL.outline, 3);
  g.fillStyle(shade(PAL.wood, 1.3), 1).fillRect(x - width / 2 + 2, y - height + 6, 2, height - 8);
  g.fillStyle(shade(PAL.wood, 0.7), 1).fillRect(x + width / 2 - 4, y - height + 6, 2, height - 8);
  if (LOOK.snow) snowCap(g, x, y - height + 1, width + 5);
  g.lineStyle(2, PAL.grassDark, 0.9);
  g.beginPath();
  g.moveTo(x - 6, y);
  g.lineTo(x - 10, y - 9);
  g.moveTo(x + 5, y);
  g.lineTo(x + 8, y - 8);
  g.moveTo(x, y);
  g.lineTo(x - 1, y - 11);
  g.strokePath();
}

/**
 * Light post-and-rail fence along a ground line from `from` to `to` (horizontal or oblique), like a farm fence.
 * Rails are drawn first, posts on top; runs are drawn back to front.
 */
export function drawFenceRun(g: G, from: Point, to: Point, spacing = 70): void {
  const [a, b] = from.y <= to.y ? [from, to] : [to, from];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const count = Math.max(1, Math.round(len / spacing));
  const at = (t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  for (const rh of RAIL_HEIGHTS) {
    const h = RAIL_THICKNESS / 2;
    poly(g, [[a.x, a.y - rh - h], [b.x, b.y - rh - h], [b.x, b.y - rh + h], [a.x, a.y - rh + h]], shade(PAL.wood, 0.95), PAL.outline, 3);
    line(g, a.x, a.y - rh - h + 2, b.x, b.y - rh - h + 2, 2, shade(PAL.wood, 1.35), 0.8);
  }
  for (let i = 0; i <= count; i++) {
    const p = at(i / count);
    drawPost(g, p.x, p.y);
  }
}

/**
 * Decorative garden gate: tall posts with ball finials, a flowering arch above, and a painted
 * picket leaf with a curved top, hinges and a heart ornament, so it clearly reads as an entrance.
 */
export function drawGate(g: G, centerX: number, baseY: number, width: number, color: number, flowers: number[], parts: 'all' | 'leaf' | 'frame' = 'all'): void {
  if (parts !== 'leaf') g.fillStyle(PAL.outline, 0.2).fillEllipse(centerX + 8, baseY + 3, width + 40, 9); // ground shadow of the whole gate
  if (parts !== 'frame') drawGateLeaf(g, centerX, baseY, width, color);
  if (parts !== 'leaf') drawGateFrame(g, centerX, baseY, width, flowers);
}

/** The swinging part of a gate: pickets on two rails, a heart, hinges and a latch. */
function drawGateLeaf(g: G, centerX: number, baseY: number, width: number, color: number): void {
  const left = centerX - width / 2;
  const right = centerX + width / 2;
  // leaf: pickets whose tops follow a gentle arc, two rails, hinges
  const leafBottom = baseY - 4;
  const leafTop = baseY - 56;
  const picketCount = 5;
  const pw = (width - 8) / picketCount;
  for (const ry of [leafTop + 16, leafBottom - 12]) box(g, left + 2, ry - 4, width - 4, 8, shade(color, 0.85), PAL.outline, 3);
  for (let i = 0; i < picketCount; i++) {
    const px = left + 4 + i * pw;
    const cx = px + pw / 2;
    const t = (cx - centerX) / (width / 2);
    const tip = leafTop - 8 * (1 - t * t); // taller in the middle
    poly(g, [[px + 1, leafBottom], [px + 1, tip + 8], [cx, tip - 4], [px + pw - 1, tip + 8], [px + pw - 1, leafBottom]], color, PAL.outline, 3);
    g.fillStyle(0xffffff, 0.28).fillRect(px + 3, tip + 8, 3, leafBottom - tip - 10);
  }
  // heart ornament in the middle
  const hy = leafTop + 28;
  g.fillStyle(0xffffff, 1).fillCircle(centerX - 4, hy - 2, 5).fillCircle(centerX + 4, hy - 2, 5).fillTriangle(centerX - 9, hy, centerX + 9, hy, centerX, hy + 11);
  g.lineStyle(2, PAL.outline, 1).strokeCircle(centerX - 4, hy - 2, 5).strokeCircle(centerX + 4, hy - 2, 5);
  // hinges and latch
  for (const hy2 of [leafTop + 16, leafBottom - 12]) {
    g.fillStyle(PAL.outline, 1).fillRect(left + 2, hy2 - 3, 12, 6);
  }
  g.fillStyle(PAL.mustard, 1).fillCircle(right - 8, leafTop + 36, 4);

}

/** The fixed part of a gate: two posts and the flower arch. */
function drawGateFrame(g: G, centerX: number, baseY: number, width: number, flowers: number[]): void {
  const left = centerX - width / 2;
  const right = centerX + width / 2;
  const postH = 84;
  const archRise = 26;
  const topY = baseY - postH;

  // posts with ball finials
  for (const px of [left - 8, right + 8]) {
    drawPost(g, px, baseY, postH, 13);
    g.fillStyle(shade(PAL.wood, 1.1), 1).fillCircle(px, topY - 8, 8);
    g.lineStyle(3, PAL.outline, 1).strokeCircle(px, topY - 8, 8);
    g.fillStyle(0xffffff, 0.45).fillCircle(px - 3, topY - 11, 2.5);
  }

  // arch between the post tops, wrapped in leaves and flowers
  const ax0 = left - 8;
  const ax1 = right + 8;
  const archPoint = (t: number): Point => ({ x: ax0 + (ax1 - ax0) * t, y: topY + 2 - archRise * Math.sin(Math.PI * t) });
  for (const [w, c, a] of [[9, PAL.outline, 1], [5, shade(PAL.wood, 1.05), 1]] as const) {
    g.lineStyle(w, c, a);
    g.beginPath();
    for (let i = 0; i <= 16; i++) {
      const p = archPoint(i / 16);
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.strokePath();
  }
  for (let i = 1; i < 12; i++) {
    const p = archPoint(i / 12);
    g.fillStyle(i % 2 ? PAL.hillNearLine : PAL.hillMid, 1).fillCircle(p.x, p.y + (i % 2 ? 3 : -2), 5);
  }
  for (let i = 0; i < 5; i++) {
    const p = archPoint((i + 1) / 6);
    g.fillStyle(flowers[i % flowers.length], 1).fillCircle(p.x, p.y - 5, 4.5);
    g.fillStyle(PAL.mustard, 1).fillCircle(p.x, p.y - 5, 1.8);
    g.lineStyle(2, PAL.outline, 0.8).strokeCircle(p.x, p.y - 5, 4.5);
  }
}

/** Small flower patch: green stems with colored blooms. */
export function drawFlowers(g: G, x: number, y: number, colors: number[], count: number, rng: Rng): void {
  if (!LOOK.flowers) return;
  for (let i = 0; i < count; i++) {
    const fx = x + (rng.next() - 0.5) * 70;
    const fy = y + (rng.next() - 0.5) * 22;
    line(g, fx, fy, fx, fy - 12, 3, PAL.hillNearLine);
    g.fillStyle(colors[i % colors.length], 1).fillCircle(fx, fy - 15, 5);
    g.fillStyle(PAL.mustard, 1).fillCircle(fx, fy - 15, 2);
    g.lineStyle(2, PAL.outline, 0.8).strokeCircle(fx, fy - 15, 5);
  }
}

/** Trees in the shaded 3-tone style; `x,y` is the base of the trunk. */
export function drawTree(g: G, x: number, y: number, kind: TreeKind, scale = 1): void {
  if (kind === 'none') return;
  const s = scale;
  g.fillStyle(PAL.outline, 0.28).fillEllipse(x + 30 * s, y + 2, 110 * s, 20 * s);
  const trunkW = (kind === 'birch' ? 12 : 18) * s;
  const trunkH = (kind === 'pine' ? 40 : 66) * s;
  const trunkColor = kind === 'birch' ? 0xf1eadb : PAL.woodDark;
  box(g, x - trunkW / 2, y - trunkH, trunkW, trunkH, trunkColor, PAL.outline, 3);
  g.fillStyle(shade(trunkColor, 0.7), 1).fillRect(x + trunkW * 0.15, y - trunkH + 2, trunkW * 0.3, trunkH - 4);
  if (kind === 'birch') {
    for (let i = 0; i < 4; i++) g.fillStyle(PAL.outline, 1).fillRect(x - trunkW / 2 + 2, y - trunkH + 8 + i * 14 * s, trunkW * 0.5, 3 * s);
  }
  const dark = PAL.grassDark;
  const mid = PAL.hillNearLine;
  const light = shade(PAL.hillMid, 1.05);
  const blob = (bx: number, by: number, r: number) => {
    g.fillStyle(dark, 1).fillCircle(bx, by, r);
    g.fillStyle(mid, 1).fillCircle(bx - r * 0.1, by - r * 0.12, r * 0.85);
    g.fillStyle(light, 1).fillCircle(bx - r * 0.3, by - r * 0.35, r * 0.45);
    g.lineStyle(3, PAL.outline, 1).strokeCircle(bx, by, r);
  };
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) {
      const w = (74 - i * 16) * s;
      const ty = y - trunkH - i * 40 * s;
      poly(g, [[x - w / 2, ty], [x + w / 2, ty], [x, ty - 56 * s]], mid, PAL.outline, 3);
      poly(g, [[x, ty], [x + w / 2, ty], [x, ty - 56 * s]], dark, null);
      poly(g, [[x - w / 2, ty], [x - w * 0.1, ty], [x - w * 0.1, ty - 40 * s]], light, null, 0, 0.5);
      if (LOOK.snow) snowCap(g, x, ty - 44 * s, w * 0.36);
    }
    return;
  }
  const top = y - trunkH;
  blob(x - 30 * s, top - 6 * s, 34 * s);
  blob(x + 30 * s, top - 6 * s, 34 * s);
  blob(x, top - 34 * s, 42 * s);
  if (LOOK.blossom !== null) {
    for (const [ax, ay] of [[-42, -6], [-24, -30], [-8, -12], [6, -60], [20, -38], [40, -14], [-12, -48], [30, 8], [-30, 10]]) {
      g.fillStyle(LOOK.blossom, 1).fillCircle(x + ax * s, top + ay * s, 6 * s);
      g.fillStyle(0xffffff, 0.8).fillCircle(x + ax * s, top + ay * s, 2.2 * s);
    }
  }
  if (LOOK.snow) {
    snowCap(g, x, top - 72 * s, 52 * s);
    snowCap(g, x - 36 * s, top - 36 * s, 40 * s);
    snowCap(g, x + 36 * s, top - 36 * s, 40 * s);
  }
  if (kind === 'apple' && !LOOK.snow && LOOK.blossom === null) {
    for (const [ax, ay] of [[-24, -10], [18, -30], [32, -4], [-6, -44], [-34, -34]]) {
      g.fillStyle(PAL.coral, 1).fillCircle(x + ax * s, top + ay * s, 6 * s);
      g.fillStyle(0xffffff, 0.5).fillCircle(x + (ax - 2) * s, top + (ay - 2) * s, 2 * s);
    }
  }
}
