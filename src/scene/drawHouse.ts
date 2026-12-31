import Phaser from 'phaser';
import { DEPTH_DX_PER_DY } from './layout';
import { PAL, shade } from './palette';
import { snowCap } from './drawProps';
import { LOOK } from './season';
import { box, line, poly, type Pt } from './shapes';
import type { YardStyle } from './yardStyle';

type G = Phaser.GameObjects.Graphics;

// Oblique projection: depth goes up and to the right (same vector as garden and fence).
// The house has a gable end facing the street; the ridge runs into the depth, so both roof slopes are visible.
const W = 300; // front wall width
const H = 170; // wall height
const DY = 62; // depth, vertical component
export const HOUSE_DEPTH_DX = DY * DEPTH_DX_PER_DY;
export const HOUSE_DEPTH_DY = DY;
const DX = HOUSE_DEPTH_DX; // depth, horizontal component
const RH = 86; // ridge height above the wall top
const O = 16; // roof overhang (sides)
const DOOR_W = 66;
const DOOR_H = 104;
const DOOR_OFFSET = 80; // door center from the left edge of the front wall

export interface HouseAnchors {
  /** Door on the front wall; the helper walks out of it. */
  door: { x: number; y: number; w: number; h: number };
  /** Center of the front window (dirty laundry is tossed out of it into the basket). */
  window: { x: number; y: number };
  /** Horizontal extent of the whole house including depth and overhang. */
  left: number;
  right: number;
  /** Front wall corners (x0..x1) at the base. */
  x0: number;
  x1: number;
}

/** Interpolate a point on a roof slope: f = 0 at the eave, 1 at the ridge; u = 0 front, 1 back. */
function slopePoint(eaveFront: Pt, ridgeFront: Pt, f: number, u: number): Pt {
  return [
    eaveFront[0] + (ridgeFront[0] - eaveFront[0]) * f + u * DX,
    eaveFront[1] + (ridgeFront[1] - eaveFront[1]) * f - u * DY,
  ];
}

function drawSlope(g: G, eaveFront: Pt, ridgeFront: Pt, color: number): void {
  const p = (f: number, u: number) => slopePoint(eaveFront, ridgeFront, f, u);
  poly(g, [p(0, 0), p(1, 0), p(1, 1), p(0, 1)], color, PAL.outline, 5);
  const rows = 7;
  for (let k = 1; k < rows; k++) {
    const f = k / rows;
    const a = p(f, 0);
    const b = p(f, 1);
    line(g, a[0], a[1], b[0], b[1], 3, shade(color, 0.72), 0.85);
    // staggered tile edges running across the slope
    const tiles = 7;
    for (let t = (k % 2) * 0.5; t < tiles; t += 1) {
      const u = t / tiles;
      if (u > 1) break;
      const s = p(f, u);
      const e = p(f - 1 / rows, u);
      line(g, s[0], s[1], e[0], e[1], 2, shade(color, 0.8), 0.7);
    }
  }
  const ra = p(1, 0);
  const rb = p(1, 1);
  line(g, ra[0], ra[1] + 5, rb[0], rb[1] + 5, 6, shade(color, 1.28), 0.9); // lit ridge cap
  if (LOOK.snow) {
    // snow lies on the upper part of the slope, with a ragged lower edge
    const edge = [1, 0.8, 0.66, 0.4, 0.2, 0].map((u, k) => p(k % 2 ? 0.42 : 0.6, u));
    poly(g, [p(1, 0), p(1, 1), ...edge], 0xffffff, null, 0, 0.95);
    for (let u = 0.1; u < 1; u += 0.2) {
      const [ex, ey] = p(0, u);
      snowCap(g, ex, ey - 2, 26);
    }
  }
}

/**
 * Draws the house with its front wall bottom at `baseY`; the door is centered on `doorCenterX`.
 * Light comes from the top-left: the left roof slope is lit, the right one and the side wall are in shade.
 */
export function drawHouse(g: G, doorCenterX: number, baseY: number, style: YardStyle): HouseAnchors {
  const x0 = doorCenterX - DOOR_OFFSET;
  const x1 = x0 + W;
  const y1 = baseY;
  const y0 = baseY - H;
  const xm = (x0 + x1) / 2;
  const apex: Pt = [xm, y0 - RH];
  const wall = style.wallColor;
  const roof = style.roofColor;

  // --- cast shadow on the lawn ---
  poly(g, [[x0 + 14, y1], [x1, y1], [x1 + DX, y1 - DY], [x1 + DX + 70, y1 - DY + 16], [x1 + 80, y1 + 28], [x0 + 40, y1 + 20]], PAL.grassDark, null, 0, 0.42);

  // --- right side wall (in shade) ---
  poly(g, [[x1, y0], [x1 + DX, y0 - DY], [x1 + DX, y1 - DY], [x1, y1]], shade(wall, 0.72));
  for (let k = 1; k < 10; k++) {
    const t = k / 10;
    line(g, x1, y0 + H * t, x1 + DX, y0 - DY + H * t, 2, shade(wall, 0.6), 0.7);
  }
  // window on the side wall, drawn in the same oblique projection (u along the depth, h = height above the ground)
  const sp = (u: number, h: number): Pt => [x1 + u * DX, y1 - h - u * DY];
  const quad = (u0: number, u1: number, h0: number, h1: number): Pt[] => [sp(u0, h0), sp(u1, h0), sp(u1, h1), sp(u0, h1)];
  poly(g, quad(0.2, 0.8, 54, 136), shade(wall, 0.9), PAL.outline, 3); // frame
  poly(g, quad(0.27, 0.73, 62, 128), PAL.glass, PAL.outline, 3);
  const [ga, gb] = [sp(0.27, 128), sp(0.73, 128)];
  poly(g, [[ga[0], ga[1]], [gb[0], gb[1]], [gb[0], gb[1] + 14], [ga[0], ga[1] + 14]], PAL.outline, null, 0, 0.25); // frame shadow on the glass
  line(g, sp(0.5, 62)[0], sp(0.5, 62)[1], sp(0.5, 128)[0], sp(0.5, 128)[1], 3, shade(wall, 0.9));
  line(g, sp(0.27, 95)[0], sp(0.27, 95)[1], sp(0.73, 95)[0], sp(0.73, 95)[1], 3, shade(wall, 0.9));
  poly(g, [sp(0.32, 70), sp(0.42, 70), sp(0.42, 100), sp(0.32, 100)], 0xffffff, null, 0, 0.28); // reflection
  // sill sticking out of the wall (top face + front edge)
  const sa = sp(0.17, 54);
  const sb = sp(0.83, 54);
  poly(g, [sa, sb, [sb[0] + 9, sb[1]], [sa[0] + 9, sa[1]]], shade(wall, 1.05), PAL.outline, 2);
  poly(g, [[sa[0] + 9, sa[1]], [sb[0] + 9, sb[1]], [sb[0] + 9, sb[1] + 5], [sa[0] + 9, sa[1] + 5]], shade(wall, 0.7), PAL.outline, 2);

  // --- front wall with siding and ambient shading ---
  box(g, x0, y0, W, H, wall, PAL.outline, 4);
  for (let y = y0 + 16; y < y1 - 4; y += 14) line(g, x0 + 4, y, x1 - 4, y, 2, shade(wall, 0.9), 0.9);
  g.fillStyle(PAL.outline, 0.12).fillRect(x0 + 2, y1 - 26, W - 4, 24);
  g.fillStyle(0xffffff, 0.2).fillRect(x0 + 2, y0 + 2, 10, H - 4);
  g.fillStyle(PAL.outline, 0.1).fillRect(x1 - 14, y0 + 2, 12, H - 4);

  // --- front gable triangle (wall colored) ---
  poly(g, [[x0, y0], [x1, y0], apex], shade(wall, 0.96));
  for (let y = y0 - 12; y > apex[1] + 14; y -= 14) {
    const t = (y0 - y) / RH;
    const half = (W / 2) * (1 - t);
    line(g, xm - half + 6, y, xm + half - 6, y, 2, shade(wall, 0.88), 0.9);
  }
  if (style.atticWindow !== 'none') {
    const cy = y0 - RH * 0.42;
    if (style.atticWindow === 'round') {
      g.fillStyle(PAL.glass, 1).fillCircle(xm, cy, 17);
      g.lineStyle(4, PAL.outline, 1).strokeCircle(xm, cy, 17);
      g.lineStyle(3, shade(wall, 1.05), 1);
      g.beginPath();
      g.moveTo(xm - 17, cy);
      g.lineTo(xm + 17, cy);
      g.moveTo(xm, cy - 17);
      g.lineTo(xm, cy + 17);
      g.strokePath();
    } else {
      box(g, xm - 15, cy - 15, 30, 30, PAL.glass, PAL.outline, 4);
      line(g, xm, cy - 15, xm, cy + 15, 3, shade(wall, 1.05));
    }
  }

  // --- roof slopes (left lit, right shaded), front barge boards ---
  const eaveL: Pt = [x0 - O, y0 + 6];
  const eaveR: Pt = [x1 + O, y0 + 6];
  drawSlope(g, eaveR, apex, shade(roof, 0.8));
  drawSlope(g, eaveL, apex, shade(roof, 1.06));
  // front barge boards give the roof visible thickness
  for (const [a, b] of [[eaveL, apex], [apex, eaveR]] as const) {
    line(g, a[0], a[1] + 2, b[0], b[1] + 2, 9, shade(roof, 0.6), 1);
    line(g, a[0], a[1] + 2, b[0], b[1] + 2, 3, PAL.outline, 1);
  }
  // eave shadow on the front wall
  g.fillStyle(PAL.outline, 0.28).fillRect(x0 + 2, y0 + 8, W - 4, 14);

  // --- chimney: a vertical box whose base follows the roof plane (slanted bottom edge, flat top) ---
  if (style.hasChimney) {
    const [eave, f1, f2] = style.chimneyOnLeftSlope ? [eaveL, 0.4, 0.66] : [eaveR, 0.4, 0.66];
    const u0 = 0.45;
    const du = 0.26;
    const p1 = slopePoint(eave, apex, f1, u0);
    const p2 = slopePoint(eave, apex, f2, u0);
    const [pl, pr] = p1[0] < p2[0] ? [p1, p2] : [p2, p1];
    const topY = Math.min(p1[1], p2[1]) - 56;
    const ox = du * DX;
    const oy = du * DY;
    // right face (in shade): its base runs along the depth direction
    poly(g, [pr, [pr[0] + ox, pr[1] - oy], [pr[0] + ox, topY - oy], [pr[0], topY]], shade(PAL.wood, 0.68));
    // front face with brick courses
    poly(g, [pl, pr, [pr[0], topY], [pl[0], topY]], PAL.wood);
    for (let by = topY + 10; by < Math.min(pl[1], pr[1]); by += 12) line(g, pl[0] + 2, by, pr[0] - 2, by, 2, shade(PAL.wood, 0.72), 0.85);
    g.fillStyle(0xffffff, 0.16).fillRect(pl[0] + 2, topY + 2, 5, Math.min(pl[1], pr[1]) - topY - 4);
    // top face with the flue opening
    poly(g, [[pl[0] - 3, topY], [pr[0] + 3, topY], [pr[0] + ox + 3, topY - oy], [pl[0] + ox - 3, topY - oy]], shade(PAL.wood, 1.25));
    poly(g, [[pl[0] + 6, topY - 1], [pr[0] - 4, topY - 1], [pr[0] - 4 + ox * 0.8, topY - oy * 0.8], [pl[0] + 6 + ox * 0.8, topY - oy * 0.8]], PAL.outline, null, 0, 0.85);
    if (LOOK.snow) snowCap(g, (pl[0] + pr[0]) / 2 + ox / 2, topY - oy / 2 - 3, pr[0] - pl[0] + 6);
  }

  // --- stoop and door (the helper walks out of it) ---
  const door = { x: doorCenterX - DOOR_W / 2, y: y1 - DOOR_H, w: DOOR_W, h: DOOR_H };
  box(g, door.x - 14, y1 - 12, DOOR_W + 28, 12, shade(PAL.sidewalk, 0.85));
  g.fillStyle(0xffffff, 0.35).fillRect(door.x - 12, y1 - 11, DOOR_W + 24, 4);
  box(g, door.x - 6, door.y - 6, door.w + 12, door.h + 6, shade(wall, 1.08));
  box(g, door.x, door.y, door.w, door.h, style.accentColor);
  g.fillStyle(PAL.outline, 0.25).fillRect(door.x + 2, door.y + 2, door.w - 4, 12); // lintel shadow
  for (const py of [door.y + 14, door.y + 58]) {
    box(g, door.x + 9, py, 18, 34, shade(style.accentColor, 0.78), null);
    box(g, door.x + 39, py, 18, 34, shade(style.accentColor, 0.78), null);
    line(g, door.x + 9, py, door.x + 27, py, 2, shade(style.accentColor, 1.35), 0.9);
    line(g, door.x + 39, py, door.x + 57, py, 2, shade(style.accentColor, 1.35), 0.9);
  }
  g.fillStyle(PAL.mustard, 1).fillCircle(door.x + 56, door.y + 54, 5);
  g.fillStyle(0xffffff, 0.6).fillCircle(door.x + 54, door.y + 52, 2);

  // --- small window on the left of the front wall ---
  const win = { x: x0 + 192, y: y0 + 46, w: 58, h: 52 };
  if (style.hasShutters) {
    for (const sx of [win.x - 20, win.x + win.w + 4]) {
      box(g, sx, win.y - 2, 16, win.h + 4, style.accentColor);
      for (let sy = win.y + 4; sy < win.y + win.h; sy += 9) line(g, sx + 2, sy, sx + 14, sy, 2, shade(style.accentColor, 0.7), 0.9);
    }
  }
  box(g, win.x - 6, win.y - 6, win.w + 12, win.h + 12, shade(wall, 1.08));
  box(g, win.x, win.y, win.w, win.h, PAL.glass);
  g.fillStyle(PAL.outline, 0.28).fillRect(win.x + 2, win.y + 2, win.w - 4, 9);
  line(g, win.x + win.w / 2, win.y, win.x + win.w / 2, win.y + win.h, 4, shade(wall, 1.08));
  line(g, win.x, win.y + win.h / 2, win.x + win.w, win.y + win.h / 2, 4, shade(wall, 1.08));
  g.lineStyle(3, PAL.outline, 1).strokeRect(win.x, win.y, win.w, win.h);
  poly(g, [[win.x + 8, win.y + win.h - 5], [win.x + 20, win.y + 12], [win.x + 28, win.y + 12], [win.x + 16, win.y + win.h - 5]], 0xffffff, null, 0, 0.3);
  // flower box under the window
  box(g, win.x - 10, win.y + win.h + 6, win.w + 20, 12, style.accentColor);
  if (LOOK.snow) snowCap(g, win.x + win.w / 2, win.y + win.h + 5, win.w + 18);
  for (let i = 0; LOOK.flowers && i < 5; i++) {
    const fx = win.x - 4 + i * ((win.w + 8) / 4);
    g.fillStyle(PAL.hillNearLine, 1).fillCircle(fx, win.y + win.h + 5, 5);
    g.fillStyle(style.flowerColors[i % style.flowerColors.length], 1).fillCircle(fx, win.y + win.h, 4);
  }

  return { door, window: { x: win.x + win.w / 2, y: win.y + win.h / 2 }, left: x0 - O, right: x1 + DX + O, x0, x1 };
}
