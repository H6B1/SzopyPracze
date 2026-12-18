import Phaser from 'phaser';
import { LINE_SLOTS } from '../config';
import { Rng } from '../core/rng';
import { drawHouse } from './drawHouse';
import { drawBush, drawFence, drawPeg, drawPole } from './drawProps';
import { FENCE_Y, GARDEN_TOP_Y, YARD_WIDTH } from './layout';
import { PAL, shade } from './palette';
import { box, line } from './shapes';

type G = Phaser.GameObjects.Graphics;

/** Positions of things in a yard that gameplay will need (absolute coordinates). */
export interface YardAnchors {
  lineY: number;
  slotXs: number[];
  window: { x: number; y: number; w: number; h: number };
}

export const WIRE_Y = 650;
const WIRE_SAG = 16;
const HOUSE_BASE_Y = GARDEN_TOP_Y + 6; // house stands at the back edge of the lawn

export function drawYard(g: G, left: number, roofColor: number, seed: number): YardAnchors {
  const rng = new Rng(seed);
  const cx = left + YARD_WIDTH / 2;
  const lawnH = FENCE_Y - GARDEN_TOP_Y;

  // --- lawn: base, sunlit back strip, darker front, hatch strokes ---
  g.fillStyle(PAL.grass, 1).fillRoundedRect(left + 16, GARDEN_TOP_Y, YARD_WIDTH - 32, lawnH, 18);
  g.fillStyle(shade(PAL.grass, 1.12), 1).fillRoundedRect(left + 16, GARDEN_TOP_Y + 30, YARD_WIDTH - 32, 90, 14);
  g.fillStyle(PAL.grassDark, 0.18).fillRect(left + 18, FENCE_Y - 70, YARD_WIDTH - 36, 66);
  for (let i = 0; i < 90; i++) {
    const x = left + 30 + rng.next() * (YARD_WIDTH - 60);
    const y = GARDEN_TOP_Y + 14 + rng.next() * (lawnH - 30);
    g.lineStyle(3, PAL.grassDark, 0.55);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y - 12);
    g.moveTo(x + 6, y);
    g.lineTo(x + 8, y - 10);
    g.strokePath();
  }
  g.lineStyle(4, PAL.outline, 0.8).strokeRoundedRect(left + 16, GARDEN_TOP_Y, YARD_WIDTH - 32, lawnH, 18);

  // --- stone path from the door ---
  const pathX = cx - (340 + 64) / 2 + 44; // aligned with the door
  for (let y = HOUSE_BASE_Y + 4, k = 0; y < GARDEN_TOP_Y + 110; y += 26, k++) {
    box(g, pathX + (k % 2) * 6, y, 76, 20, shade(PAL.sidewalk, 0.95), PAL.outline, 2);
    line(g, pathX + (k % 2) * 6 + 3, y + 3, pathX + (k % 2) * 6 + 70, y + 3, 2, 0xffffff, 0.4);
  }

  // --- house (3D) and bushes ---
  const house = drawHouse(g, cx, HOUSE_BASE_Y, roofColor);
  drawBush(g, house.left + 34, HOUSE_BASE_Y + 2, 30);
  drawBush(g, house.left + 170, HOUSE_BASE_Y + 4, 24);

  // --- drying line: two poles, sagging wire ---
  const poleL = left + 70;
  const poleR = left + YARD_WIDTH - 70;
  drawPole(g, poleL, WIRE_Y - 40, WIRE_Y + 150);
  drawPole(g, poleR, WIRE_Y - 40, WIRE_Y + 150);
  const wireAt = (t: number) => WIRE_Y + WIRE_SAG * Math.sin(Math.PI * t);
  const steps = 24;
  // wire shadow on the lawn, then the wire itself
  g.lineStyle(3, PAL.outline, 0.18);
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = poleL + (poleR - poleL) * t + 14;
    const y = WIRE_Y + 118 + WIRE_SAG * Math.sin(Math.PI * t) * 0.3;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokePath();
  g.lineStyle(3, PAL.wire, 1);
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = poleL + (poleR - poleL) * t;
    if (i === 0) g.moveTo(x, wireAt(t));
    else g.lineTo(x, wireAt(t));
  }
  g.strokePath();

  const slotXs: number[] = [];
  for (let s = 0; s < LINE_SLOTS; s++) {
    const t = (s + 1) / (LINE_SLOTS + 1);
    const x = poleL + (poleR - poleL) * t;
    slotXs.push(x);
    drawPeg(g, x, wireAt(t));
  }

  // --- fence ---
  drawFence(g, left, YARD_WIDTH);

  return { lineY: WIRE_Y, slotXs, window: house.window };
}
