import Phaser from 'phaser';
import { LINE_SLOTS } from '../config';
import { Rng } from '../core/rng';
import {
  FENCE_Y,
  GARDEN_TOP_Y,
  HOUSE_TOP_Y,
  HOUSE_WALL_TOP_Y,
  PLOT_WIDTH,
} from './layout';
import { PAL } from './palette';

type G = Phaser.GameObjects.Graphics;

/** Positions of things in a plot that gameplay will need (absolute coordinates). */
export interface PlotAnchors {
  lineY: number;
  slotXs: number[];
  window: { x: number; y: number; w: number; h: number };
}

export const WIRE_Y = 650;
const WIRE_SAG = 16;

function outlineRect(g: G, x: number, y: number, w: number, h: number, fill: number, lw = 4): void {
  g.fillStyle(fill, 1).fillRect(x, y, w, h);
  g.lineStyle(lw, PAL.outline, 1).strokeRect(x, y, w, h);
}

function hatchedTriangle(g: G, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, fill: number, line: number): void {
  g.fillStyle(fill, 1).fillTriangle(ax, ay, bx, by, cx, cy);
  // horizontal furrows clipped to the triangle (apex c, base a-b)
  const baseY = ay;
  for (let y = cy + 14; y < baseY - 4; y += 12) {
    const t = (y - cy) / (baseY - cy);
    const half = ((bx - ax) / 2) * t;
    const mid = (ax + bx) / 2;
    g.lineStyle(3, line, 0.8);
    g.beginPath();
    g.moveTo(mid - half + 6, y);
    g.lineTo(mid + half - 6, y);
    g.strokePath();
  }
  g.lineStyle(5, PAL.outline, 1).strokeTriangle(ax, ay, bx, by, cx, cy);
}

export function drawPlot(g: G, left: number, roofColor: number, seed: number): PlotAnchors {
  const rng = new Rng(seed);
  const cx = left + PLOT_WIDTH / 2;

  // --- lawn with hatch strokes ---
  g.fillStyle(PAL.grass, 1).fillRoundedRect(left + 16, GARDEN_TOP_Y, PLOT_WIDTH - 32, FENCE_Y - GARDEN_TOP_Y, 18);
  for (let i = 0; i < 90; i++) {
    const x = left + 30 + rng.next() * (PLOT_WIDTH - 60);
    const y = GARDEN_TOP_Y + 14 + rng.next() * (FENCE_Y - GARDEN_TOP_Y - 30);
    g.lineStyle(3, PAL.grassDark, 0.55);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y - 12);
    g.moveTo(x + 6, y);
    g.lineTo(x + 8, y - 10);
    g.strokePath();
  }
  g.lineStyle(4, PAL.outline, 0.8).strokeRoundedRect(left + 16, GARDEN_TOP_Y, PLOT_WIDTH - 32, FENCE_Y - GARDEN_TOP_Y, 18);

  // --- path from the door ---
  g.fillStyle(PAL.sidewalk, 1).fillRect(cx - 100, HOUSE_WALL_TOP_Y + 180, 70, GARDEN_TOP_Y + 40 - (HOUSE_WALL_TOP_Y + 180));

  // --- house ---
  const wallX = cx - 170;
  const wallY = HOUSE_WALL_TOP_Y;
  const wallH = 180;
  outlineRect(g, cx + 95, HOUSE_TOP_Y + 20, 44, 90, PAL.wood); // chimney
  outlineRect(g, wallX, wallY, 340, wallH, PAL.wall);
  for (let y = wallY + 18; y < wallY + wallH - 6; y += 14) {
    g.lineStyle(2, PAL.wallShade, 0.9);
    g.beginPath();
    g.moveTo(wallX + 6, y);
    g.lineTo(wallX + 334, y);
    g.strokePath();
  }
  hatchedTriangle(g, cx - 215, wallY, cx + 215, wallY, cx, HOUSE_TOP_Y, roofColor, PAL.outline);

  // door
  outlineRect(g, cx - 110, wallY + 70, 76, 110, PAL.woodDark);
  g.fillStyle(PAL.mustard, 1).fillCircle(cx - 50, wallY + 128, 6);

  // window where the helper will appear
  const win = { x: cx + 20, y: wallY + 38, w: 120, h: 96 };
  outlineRect(g, win.x, win.y, win.w, win.h, PAL.glass);
  g.lineStyle(4, PAL.outline, 1);
  g.beginPath();
  g.moveTo(win.x + win.w / 2, win.y);
  g.lineTo(win.x + win.w / 2, win.y + win.h);
  g.moveTo(win.x, win.y + win.h / 2);
  g.lineTo(win.x + win.w, win.y + win.h / 2);
  g.strokePath();
  outlineRect(g, win.x - 8, win.y + win.h, win.w + 16, 12, PAL.wood);

  // --- drying line: two poles, sagging wire ---
  const poleL = left + 70;
  const poleR = left + PLOT_WIDTH - 70;
  for (const px of [poleL, poleR]) outlineRect(g, px - 7, WIRE_Y - 40, 14, 190, PAL.woodDark, 3);
  g.lineStyle(3, PAL.wire, 1);
  g.beginPath();
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = poleL + (poleR - poleL) * t;
    const y = WIRE_Y + WIRE_SAG * Math.sin(Math.PI * t);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokePath();

  // slot markers (little pegs) evenly spread along the wire
  const slotXs: number[] = [];
  for (let s = 0; s < LINE_SLOTS; s++) {
    const t = (s + 1) / (LINE_SLOTS + 1);
    const x = poleL + (poleR - poleL) * t;
    slotXs.push(x);
    const y = WIRE_Y + WIRE_SAG * Math.sin(Math.PI * t);
    outlineRect(g, x - 5, y - 4, 10, 22, PAL.coral, 2);
  }

  // --- fence ---
  g.lineStyle(4, PAL.outline, 1);
  for (const ry of [FENCE_Y - 34, FENCE_Y - 14]) {
    g.fillStyle(PAL.wood, 1).fillRect(left + 4, ry - 4, PLOT_WIDTH - 28, 8);
    g.strokeRect(left + 4, ry - 4, PLOT_WIDTH - 28, 8);
  }
  for (let x = left + 10; x < left + PLOT_WIDTH - 20; x += 34) {
    g.fillStyle(PAL.wood, 1).fillRect(x, FENCE_Y - 52, 22, 52);
    g.strokeRect(x, FENCE_Y - 52, 22, 52);
    g.fillStyle(PAL.wood, 1).fillTriangle(x, FENCE_Y - 52, x + 22, FENCE_Y - 52, x + 11, FENCE_Y - 64);
    g.strokeTriangle(x, FENCE_Y - 52, x + 22, FENCE_Y - 52, x + 11, FENCE_Y - 64);
  }

  return { lineY: WIRE_Y, slotXs, window: win };
}
