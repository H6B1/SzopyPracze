import Phaser from 'phaser';
import { GATE_COL, WIRE_ROW } from '../config';
import { Rng } from '../core/rng';
import { drawHouse } from './drawHouse';
import { drawBush, drawFenceRun, drawFlowers, drawGate, drawMailbox, drawPeg, drawPole, drawTree } from './drawProps';
import { gardenGrid, lineSlotCols, type GardenGrid } from './gardenGrid';
import { CELL_W, DEPTH_DX_PER_DY, FENCE_Y, GARDEN_BACK_Y, GARDEN_FRONT_Y, YARD_WIDTH } from './layout';
import { PAL, shade } from './palette';
import { dashedLine, poly, type Pt } from './shapes';
import type { YardStyle } from './yardStyle';

type G = Phaser.GameObjects.Graphics;

/** Positions of things in a yard that gameplay will need (absolute coordinates). */
export interface YardAnchors {
  grid: GardenGrid;
  door: { x: number; y: number; w: number; h: number };
  /** Hanging spots on the drying line: the cell the player stands in and where the peg is. */
  lineSlots: { col: number; row: number; pegX: number; pegY: number }[];
}

const FENCE_MARGIN = 12; // fence stands this far outside the garden edge
const FRONT_FENCE_Y = GARDEN_FRONT_Y + 14;
const WIRE_SAG = 14;
const WIRE_HEIGHT = 124; // wire height above the ground

export function drawYard(g: G, left: number, style: YardStyle, seed: number): YardAnchors {
  const rng = new Rng(seed);
  const grid = gardenGrid(left);
  const { cols, rows } = grid;
  const fenceShift = (GARDEN_FRONT_Y + 14 - GARDEN_FRONT_Y) * DEPTH_DX_PER_DY; // keeps side fences parallel to the grid

  // --- outer yard lawn with hatch strokes ---
  const yardTop = GARDEN_BACK_Y - 36;
  g.fillStyle(shade(PAL.grass, 1.04), 1).fillRoundedRect(left + 6, yardTop, YARD_WIDTH - 12, FENCE_Y - yardTop, 20);
  for (let i = 0; i < 110; i++) {
    const x = left + 20 + rng.next() * (YARD_WIDTH - 40);
    const y = yardTop + 16 + rng.next() * (FENCE_Y - yardTop - 30);
    g.lineStyle(3, PAL.grassDark, 0.4);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y - 11);
    g.moveTo(x + 6, y);
    g.lineTo(x + 8, y - 9);
    g.strokePath();
  }
  g.lineStyle(4, PAL.outline, 0.7).strokeRoundedRect(left + 6, yardTop, YARD_WIDTH - 12, FENCE_Y - yardTop, 20);

  // --- garden: mown parallelogram with subtle cell hints ---
  const [bl, br, fr, fl] = [grid.corner(0, 0), grid.corner(cols, 0), grid.corner(cols, rows), grid.corner(0, rows)];
  poly(g, [[bl.x, bl.y], [br.x, br.y], [fr.x, fr.y], [fl.x, fl.y]], shade(PAL.grass, 1.14), null);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = grid.cellCorners(c, r);
      if ((c + r) % 2 === 0) poly(g, k.map((p): Pt => [p.x, p.y]), PAL.grassDark, null, 0, 0.07);
    }
  }
  // the path column from the door to the gate
  const pathCol = grid.cellCorners(GATE_COL, 0);
  const pathEnd = grid.cellCorners(GATE_COL, rows - 1);
  poly(g, [[pathCol[0].x, pathCol[0].y], [pathCol[1].x, pathCol[1].y], [pathEnd[2].x, pathEnd[2].y], [pathEnd[3].x, pathEnd[3].y]], shade(PAL.sidewalk, 1.0), null, 0, 0.55);
  // faint, broken grid lines (hints only)
  for (let c = 1; c < cols; c++) {
    const a = grid.corner(c, 0);
    const b = grid.corner(c, rows);
    dashedLine(g, a.x, a.y, b.x, b.y, 12, 16, 3, PAL.grassDark, 0.38);
  }
  for (let r = 1; r < rows; r++) {
    const a = grid.corner(0, r);
    const b = grid.corner(cols, r);
    dashedLine(g, a.x, a.y, b.x, b.y, 12, 16, 3, PAL.grassDark, 0.38);
  }
  // little grass tufts on the grid vertices
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const p = grid.corner(c, r);
      g.lineStyle(3, PAL.grassDark, 0.6);
      g.beginPath();
      g.moveTo(p.x - 5, p.y);
      g.lineTo(p.x - 8, p.y - 9);
      g.moveTo(p.x, p.y);
      g.lineTo(p.x, p.y - 11);
      g.moveTo(p.x + 5, p.y);
      g.lineTo(p.x + 8, p.y - 9);
      g.strokePath();
    }
  }
  g.lineStyle(3, PAL.outline, 0.5);
  g.beginPath();
  g.moveTo(bl.x, bl.y);
  g.lineTo(br.x, br.y);
  g.lineTo(fr.x, fr.y);
  g.lineTo(fl.x, fl.y);
  g.closePath();
  g.strokePath();

  // --- house: its door sits above the path column ---
  const doorX = grid.corner(GATE_COL + 0.5, 0).x;
  const house = drawHouse(g, doorX, GARDEN_BACK_Y, style);

  // --- greenery and extras around the house ---
  const bushXs = [house.left + 6, house.left + 166, house.left + 336];
  for (let i = 0; i < style.bushCount; i++) drawBush(g, bushXs[i], GARDEN_BACK_Y + 3 - (i === 2 ? 8 : 0), i === 0 ? 28 : 22);
  drawFlowers(g, left + 120, FENCE_Y - 110, style.flowerColors, 6, rng);
  drawFlowers(g, left + YARD_WIDTH - 70, GARDEN_BACK_Y + 150, style.flowerColors, 5, rng);
  drawTree(g, left + 64, GARDEN_BACK_Y + 14, style.treeKind, 0.8);
  if (style.hasMailbox) drawMailbox(g, left + YARD_WIDTH - 40, FENCE_Y - 10, style.accentColor);

  // --- fence around the garden (side fences are oblique, front fence has a gate) ---
  const sx = FENCE_MARGIN;
  const leftBack: Point2 = { x: bl.x - sx, y: GARDEN_BACK_Y };
  const leftFront: Point2 = { x: fl.x - sx - fenceShift, y: FRONT_FENCE_Y };
  const rightBack: Point2 = { x: br.x + sx, y: GARDEN_BACK_Y };
  const rightFront: Point2 = { x: fr.x + sx - fenceShift, y: FRONT_FENCE_Y };
  drawFenceRun(g, leftBack, leftFront, 12, 36);
  drawFenceRun(g, rightBack, rightFront, 12, 36);
  drawFenceRun(g, { x: house.right - 20, y: GARDEN_BACK_Y }, rightBack, 22, 34); // back fence beside the house
  const gateX = grid.corner(GATE_COL + 0.5, rows).x - fenceShift;
  const gateW = CELL_W - 18;
  drawFenceRun(g, leftFront, { x: gateX - gateW / 2 - 24, y: FRONT_FENCE_Y });
  drawFenceRun(g, { x: gateX + gateW / 2 + 24, y: FRONT_FENCE_Y }, rightFront);
  drawGate(g, gateX, FRONT_FENCE_Y, gateW, style.accentColor);

  // --- drying line: two poles at the garden edges in the wire row, sagging wire, pegs ---
  const rowMidY = grid.cellCenter(0, WIRE_ROW).y;
  const poleXl = grid.corner(0, WIRE_ROW + 0.5).x + 6;
  const poleXr = grid.corner(cols, WIRE_ROW + 0.5).x - 6;
  const groundY = rowMidY + 14;
  const topY = groundY - WIRE_HEIGHT;
  drawPole(g, poleXl, topY, groundY);
  drawPole(g, poleXr, topY, groundY);
  const wireY = (x: number) => topY + 8 + WIRE_SAG * Math.sin((Math.PI * (x - poleXl)) / (poleXr - poleXl));
  const steps = 28;
  g.lineStyle(3, PAL.outline, 0.2); // wire shadow on the ground
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = poleXl + ((poleXr - poleXl) * i) / steps;
    if (i === 0) g.moveTo(x + 12, groundY + 4);
    else g.lineTo(x + 12, groundY + 4);
  }
  g.strokePath();
  g.lineStyle(3, PAL.wire, 1);
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = poleXl + ((poleXr - poleXl) * i) / steps;
    if (i === 0) g.moveTo(x, wireY(x));
    else g.lineTo(x, wireY(x));
  }
  g.strokePath();
  const lineSlots = lineSlotCols().map((col) => {
    const cell = grid.cellCenter(col, WIRE_ROW);
    drawPeg(g, cell.x, wireY(cell.x));
    return { col, row: WIRE_ROW, pegX: cell.x, pegY: wireY(cell.x) };
  });

  return { grid, door: house.door, lineSlots };
}

type Point2 = { x: number; y: number };
