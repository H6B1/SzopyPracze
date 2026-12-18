import Phaser from 'phaser';
import { Rng } from '../core/rng';
import type { Point } from './gardenGrid';
import { PAL, shade } from './palette';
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
}

/** Cylindrical wooden pole with left highlight, right shade and a ground shadow. */
export function drawPole(g: G, x: number, topY: number, bottomY: number): void {
  g.fillStyle(PAL.outline, 0.3).fillEllipse(x + 26, bottomY, 70, 16);
  const w = 16;
  box(g, x - w / 2, topY, w, bottomY - topY, PAL.wood, PAL.outline, 3);
  g.fillStyle(shade(PAL.wood, 1.3), 1).fillRect(x - w / 2 + 2, topY + 2, 4, bottomY - topY - 4);
  g.fillStyle(shade(PAL.wood, 0.65), 1).fillRect(x + 2, topY + 2, w / 2 - 4, bottomY - topY - 4);
  box(g, x - 11, topY - 8, 22, 10, shade(PAL.wood, 0.8), PAL.outline, 3); // cap
  box(g, x - 13, bottomY - 8, 26, 10, shade(PAL.sidewalk, 0.9), PAL.outline, 3); // concrete foot
}

/** A clothespin: two prongs, a darker one in shadow. */
export function drawPeg(g: G, x: number, y: number): void {
  g.fillStyle(PAL.outline, 0.25).fillEllipse(x + 8, y + 24, 22, 6);
  box(g, x - 6, y - 4, 7, 24, PAL.coral, PAL.outline, 2);
  box(g, x + 1, y - 4, 7, 24, shade(PAL.coral, 0.72), PAL.outline, 2);
}

const FENCE_HEIGHT = 52;

/**
 * Picket fence along a ground line from `from` to `to` (works for horizontal and oblique runs).
 * Pickets are drawn back to front; narrower pickets read as a side-on fence.
 */
export function drawFenceRun(g: G, from: Point, to: Point, picketWidth = 22, spacing = 34): void {
  const [a, b] = from.y <= to.y ? [from, to] : [to, from];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const count = Math.max(1, Math.round(len / spacing));
  const at = (t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  // shadow on the ground to the right of the fence
  poly(g, [[a.x + 6, a.y], [b.x + 6, b.y], [b.x + 20, b.y + 10], [a.x + 20, a.y + 10]], PAL.outline, null, 0, 0.2);
  // rails
  for (const rh of [34, 14]) {
    poly(g, [[a.x, a.y - rh - 4], [b.x, b.y - rh - 4], [b.x, b.y - rh + 4], [a.x, a.y - rh + 4]], shade(PAL.wood, 0.85), PAL.outline, 3);
  }
  for (let i = 0; i <= count; i++) {
    const p = at(i / count);
    const x = p.x - picketWidth / 2;
    const y = p.y;
    box(g, x, y - FENCE_HEIGHT, picketWidth, FENCE_HEIGHT, PAL.wood, PAL.outline, 3);
    g.fillStyle(shade(PAL.wood, 1.25), 1).fillRect(x + 2, y - FENCE_HEIGHT + 2, Math.max(2, picketWidth * 0.22), FENCE_HEIGHT - 4);
    g.fillStyle(shade(PAL.wood, 0.7), 1).fillRect(x + picketWidth * 0.72, y - FENCE_HEIGHT + 2, Math.max(2, picketWidth * 0.18), FENCE_HEIGHT - 4);
    poly(g, [[x, y - FENCE_HEIGHT], [x + picketWidth, y - FENCE_HEIGHT], [p.x, y - FENCE_HEIGHT - 12]], PAL.wood, PAL.outline, 3);
    poly(g, [[p.x, y - FENCE_HEIGHT], [x + picketWidth, y - FENCE_HEIGHT], [p.x, y - FENCE_HEIGHT - 12]], shade(PAL.wood, 0.75), null);
  }
}

/** A gate in the front fence: two posts and a framed leaf with a diagonal brace. */
export function drawGate(g: G, centerX: number, baseY: number, width: number, color: number): void {
  const h = FENCE_HEIGHT - 6;
  g.fillStyle(PAL.outline, 0.2).fillRect(centerX - width / 2 + 6, baseY, width + 10, 10);
  const leafX = centerX - width / 2;
  box(g, leafX, baseY - h, width, h, color, PAL.outline, 4);
  box(g, leafX + 6, baseY - h + 6, width - 12, h - 12, shade(color, 0.7), null);
  line(g, leafX + 6, baseY - 6, leafX + width - 6, baseY - h + 6, 6, color);
  line(g, leafX + 6, baseY - 6, leafX + width - 6, baseY - h + 6, 2, PAL.outline, 0.8);
  g.fillStyle(0xffffff, 0.3).fillRect(leafX + 3, baseY - h + 3, width - 6, 3);
  for (const px of [leafX - 11, leafX + width + 11]) {
    box(g, px - 9, baseY - FENCE_HEIGHT - 14, 18, FENCE_HEIGHT + 14, shade(PAL.wood, 0.9), PAL.outline, 3);
    g.fillStyle(shade(PAL.wood, 1.3), 1).fillRect(px - 7, baseY - FENCE_HEIGHT - 12, 4, FENCE_HEIGHT + 10);
    box(g, px - 12, baseY - FENCE_HEIGHT - 22, 24, 10, PAL.wood, PAL.outline, 3);
  }
}

/** Small flower patch: green stems with colored blooms. */
export function drawFlowers(g: G, x: number, y: number, colors: number[], count: number, rng: Rng): void {
  for (let i = 0; i < count; i++) {
    const fx = x + (rng.next() - 0.5) * 70;
    const fy = y + (rng.next() - 0.5) * 22;
    line(g, fx, fy, fx, fy - 12, 3, PAL.hillNearLine);
    g.fillStyle(colors[i % colors.length], 1).fillCircle(fx, fy - 15, 5);
    g.fillStyle(PAL.mustard, 1).fillCircle(fx, fy - 15, 2);
    g.lineStyle(2, PAL.outline, 0.8).strokeCircle(fx, fy - 15, 5);
  }
}

/** Mailbox on a post. */
export function drawMailbox(g: G, x: number, baseY: number, color: number): void {
  g.fillStyle(PAL.outline, 0.25).fillEllipse(x + 12, baseY + 2, 34, 8);
  box(g, x - 3, baseY - 40, 6, 40, shade(PAL.wood, 0.85), PAL.outline, 2);
  box(g, x - 16, baseY - 64, 32, 24, color, PAL.outline, 3);
  g.fillStyle(0xffffff, 0.3).fillRect(x - 14, baseY - 62, 28, 5);
  g.fillStyle(shade(color, 0.7), 1).fillRect(x + 8, baseY - 62, 6, 20);
  box(g, x + 16, baseY - 78, 4, 20, PAL.coral, PAL.outline, 2); // flag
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
    }
    return;
  }
  const top = y - trunkH;
  blob(x - 30 * s, top - 6 * s, 34 * s);
  blob(x + 30 * s, top - 6 * s, 34 * s);
  blob(x, top - 34 * s, 42 * s);
  if (kind === 'apple') {
    for (const [ax, ay] of [[-24, -10], [18, -30], [32, -4], [-6, -44], [-34, -34]]) {
      g.fillStyle(PAL.coral, 1).fillCircle(x + ax * s, top + ay * s, 6 * s);
      g.fillStyle(0xffffff, 0.5).fillCircle(x + (ax - 2) * s, top + (ay - 2) * s, 2 * s);
    }
  }
}
