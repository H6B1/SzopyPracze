import Phaser from 'phaser';
import { box, line, poly, type Pt } from './shapes';
import { PAL, shade } from './palette';

type G = Phaser.GameObjects.Graphics;

// Oblique ("cabinet") projection: depth goes up and to the right. Light comes from the top-left.
const W = 340; // front wall width
const H = 180; // wall height
const DX = 64; // depth offset (x)
const DY = 32; // depth offset (y, upward)
const RH = 88; // ridge height above the wall top
const O = 18; // roof overhang

export interface HouseAnchors {
  window: { x: number; y: number; w: number; h: number };
  /** Total horizontal extent of the house footprint. */
  left: number;
  right: number;
}

/** Draws a 3D-looking house whose front wall bottom is at `baseY`, centered on `cx`. */
export function drawHouse(g: G, cx: number, baseY: number, roofColor: number): HouseAnchors {
  const x0 = cx - (W + DX) / 2;
  const x1 = x0 + W;
  const y1 = baseY;
  const y0 = baseY - H;
  const ridgeY = y0 - RH - DY / 2;

  // --- cast shadow on the lawn (falls to the right and slightly toward the viewer) ---
  poly(
    g,
    [
      [x0 + 10, y1],
      [x1, y1],
      [x1 + DX, y1 - DY],
      [x1 + DX + 80, y1 - DY + 14],
      [x1 + 90, y1 + 30],
      [x0 + 40, y1 + 22],
    ],
    PAL.grassDark,
    null,
    0,
    0.45,
  );

  // --- right side wall (in shade) ---
  const sideWall = shade(PAL.wall, 0.74);
  poly(g, [[x1, y0], [x1 + DX, y0 - DY], [x1 + DX, y1 - DY], [x1, y1]], sideWall);
  for (let k = 1; k < 10; k++) {
    const t = k / 10;
    line(g, x1, y0 + H * t, x1 + DX, y0 - DY + H * t, 2, shade(PAL.wallShade, 0.8), 0.9);
  }
  // small side window
  poly(g, [[x1 + 14, y0 + 40], [x1 + 50, y0 + 22], [x1 + 50, y0 + 70], [x1 + 14, y0 + 88]], PAL.glass);
  // right gable end (triangle under the roof)
  poly(g, [[x1, y0], [x1 + DX, y0 - DY], [x1 + DX / 2, ridgeY]], shade(PAL.wall, 0.66));

  // --- front wall: siding, ambient shading ---
  box(g, x0, y0, W, H, PAL.wall, PAL.outline, 4);
  for (let y = y0 + 20; y < y1 - 4; y += 14) line(g, x0 + 4, y, x1 - 4, y, 2, PAL.wallShade, 0.9);
  // darker band near the ground (dirt / ambient occlusion)
  g.fillStyle(PAL.outline, 0.12).fillRect(x0 + 2, y1 - 26, W - 4, 24);
  // left edge light, right edge slightly darker (rounded feel)
  g.fillStyle(0xffffff, 0.18).fillRect(x0 + 2, y0 + 2, 10, H - 4);
  g.fillStyle(PAL.outline, 0.1).fillRect(x1 - 14, y0 + 2, 12, H - 4);
  // shadow cast by the roof overhang
  g.fillStyle(PAL.outline, 0.3).fillRect(x0 + 2, y0 + 6, W - 4, 22);
  g.fillStyle(PAL.outline, 0.15).fillRect(x0 + 2, y0 + 28, W - 4, 12);

  // --- stoop and door ---
  const dxo = x0 + 44;
  const dy0 = y1 - 112;
  box(g, dxo - 14, y1 - 12, 104, 12, shade(PAL.sidewalk, 0.85)); // step
  g.fillStyle(0xffffff, 0.35).fillRect(dxo - 12, y1 - 11, 100, 4);
  box(g, dxo - 6, dy0 - 6, 88, 118, PAL.wood); // frame
  box(g, dxo, dy0, 76, 112, PAL.woodDark);
  for (const py of [dy0 + 12, dy0 + 62]) {
    box(g, dxo + 10, py, 22, 38, shade(PAL.woodDark, 0.8), null);
    box(g, dxo + 44, py, 22, 38, shade(PAL.woodDark, 0.8), null);
    line(g, dxo + 10, py, dxo + 32, py, 2, shade(PAL.woodDark, 1.4), 0.9);
    line(g, dxo + 44, py, dxo + 66, py, 2, shade(PAL.woodDark, 1.4), 0.9);
  }
  g.fillStyle(PAL.mustard, 1).fillCircle(dxo + 64, dy0 + 58, 6);
  g.fillStyle(0xffffff, 0.6).fillCircle(dxo + 62, dy0 + 56, 2);

  // --- window with frame depth, shutters and glass reflection ---
  const win = { x: x0 + 196, y: y0 + 44, w: 108, h: 90 };
  const shutter = shade(roofColor, 0.9);
  for (const sx of [win.x - 36, win.x + win.w + 8]) {
    box(g, sx, win.y - 4, 28, win.h + 8, shutter);
    for (let sy = win.y + 4; sy < win.y + win.h; sy += 10) line(g, sx + 3, sy, sx + 25, sy, 2, shade(shutter, 0.7), 0.9);
  }
  box(g, win.x - 8, win.y - 8, win.w + 16, win.h + 16, shade(PAL.wall, 1.05)); // frame
  box(g, win.x, win.y, win.w, win.h, PAL.glass);
  g.fillStyle(PAL.outline, 0.28).fillRect(win.x + 2, win.y + 2, win.w - 4, 14); // frame shadow on the glass
  line(g, win.x + win.w / 2, win.y, win.x + win.w / 2, win.y + win.h, 5, shade(PAL.wall, 1.05));
  line(g, win.x, win.y + win.h / 2, win.x + win.w, win.y + win.h / 2, 5, shade(PAL.wall, 1.05));
  g.lineStyle(3, PAL.outline, 1).strokeRect(win.x, win.y, win.w, win.h);
  poly(g, [[win.x + 12, win.y + win.h - 6], [win.x + 34, win.y + 18], [win.x + 48, win.y + 18], [win.x + 26, win.y + win.h - 6]], 0xffffff, null, 0, 0.3);
  box(g, win.x - 12, win.y + win.h + 8, win.w + 24, 12, PAL.wood); // sill
  g.fillStyle(PAL.outline, 0.25).fillRect(win.x - 10, win.y + win.h + 20, win.w + 20, 6); // sill shadow

  // --- roof: front slope (a parallelogram leaning back), tile rows, fascia ---
  const slopeBottom = y0 + 6;
  const slopeRise = slopeBottom - ridgeY;
  const at = (f: number, x: number): Pt => [x + (f * DX) / 2, slopeBottom - f * slopeRise];
  const roofLit = shade(roofColor, 1.05);
  poly(g, [at(0, x0 - O), at(0, x1 + O), at(1, x1 + O), at(1, x0 - O)], roofLit, PAL.outline, 5);
  const rows = 8;
  for (let k = 1; k < rows; k++) {
    const f = k / rows;
    const a = at(f, x0 - O);
    const b = at(f, x1 + O);
    line(g, a[0], a[1], b[0], b[1], 3, shade(roofColor, 0.7), 0.85);
    // staggered tile ends
    for (let x = x0 - O + ((k % 2) * 18); x < x1 + O; x += 36) {
      const p = at(f, x);
      const q = at(f - 1 / rows, x);
      line(g, p[0], p[1], q[0], q[1], 2, shade(roofColor, 0.78), 0.7);
    }
  }
  // gradient: darker toward the ridge-lit eave is lighter; add highlight along the ridge
  const rl = at(1, x0 - O);
  const rr = at(1, x1 + O);
  line(g, rl[0], rl[1] + 4, rr[0], rr[1] + 4, 6, shade(roofColor, 1.3), 0.9);
  line(g, rl[0], rl[1], rr[0], rr[1], 4, PAL.outline, 1);
  // fascia board under the eave + its shadow
  box(g, x0 - O, slopeBottom - 2, W + 2 * O, 9, shade(roofColor, 0.62), PAL.outline, 3);

  // --- chimney (three visible faces) on the right part of the slope ---
  const cf = 0.55;
  const base = at(cf, x0 + W * 0.7);
  const cw = 38;
  const ch = 64;
  box(g, base[0], base[1] - ch, cw, ch, PAL.wood, PAL.outline, 3);
  for (let by = base[1] - ch + 12; by < base[1]; by += 14) line(g, base[0] + 2, by, base[0] + cw - 2, by, 2, shade(PAL.wood, 0.75), 0.9);
  poly(g, [[base[0] + cw, base[1] - ch], [base[0] + cw + 14, base[1] - ch - 7], [base[0] + cw + 14, base[1] - 7], [base[0] + cw, base[1]]], shade(PAL.wood, 0.7));
  poly(g, [[base[0] - 3, base[1] - ch], [base[0] + 11, base[1] - ch - 7], [base[0] + cw + 14, base[1] - ch - 7], [base[0] + cw + 3, base[1] - ch]], shade(PAL.wood, 1.25));

  return { window: win, left: x0 - O, right: x1 + DX };
}
