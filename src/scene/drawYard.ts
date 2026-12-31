import Phaser from 'phaser';
import { CHAIN, GATE_COL, WIRE_ROW } from '../config';
import { Rng } from '../core/rng';
import { drawCrater } from './drawCrater';
import { drawLitter } from './drawLitter';
import { drawHouse, HOUSE_DEPTH_DX, HOUSE_DEPTH_DY, type HouseAnchors } from './drawHouse';
import { drawBush, drawCrank, drawFenceRun, drawFlowers, drawGate, drawPeg, drawPole, drawTree, drawWire } from './drawProps';
import { gardenGrid, lineSlotCols, type GardenGrid } from './gardenGrid';
import {
  CELL_H,
  CELL_W,
  GARDEN_BACK_Y,
  GARDEN_FRONT_Y,
  YARD_DEPTH,
  yardLeft,
} from './layout';
import { PAL, shade } from './palette';
import type { Piece } from './pieces';
import { dashedLine, poly, type Pt } from './shapes';
import type { YardStyle } from './yardStyle';

type G = Phaser.GameObjects.Graphics;

/** Positions of things in a yard that gameplay will need (absolute coordinates). */
export interface YardAnchors {
  grid: GardenGrid;
  door: { x: number; y: number; w: number; h: number };
  /** Center of the house's front window. */
  window: { x: number; y: number };
  /** Center x of the house's front wall (things "in front of the house" line up with it). */
  houseX: number;
  /** Hanging spots on the drying line: the cell the player stands in and where the peg is. */
  lineSlots: { col: number; row: number; pegX: number; pegY: number }[];
  cover: LineCoverAnchor;
  /** The leaf of the garden gate (see GateView). */
  gate: Piece;
}

/** The cover over a drying line: from pole to pole (the crank is on the right one), at the height of the wire. */
export interface LineCoverAnchor {
  x0: number;
  x1: number;
  y: number;
}

export const CRANK_Y = 62; // height of the crank on its pole

/**
 * Separate static layers, so moving objects can be sorted between them by their ground y:
 * `ground` (lawn, house, back of the side fences), `line` (drying line and the side fences in front of it, at its ground y) and `front` (front fence and gates).
 */
export interface YardLayers {
  ground: G;
  line: G;
  front: G;
}

/** Ground y of the drying line poles: depth of the `line` layer. */
export function lineGroundY(grid: GardenGrid): number {
  return grid.cellCenter(0, WIRE_ROW).y + 14;
}

/** Depth of the `front` layer (front fence line). */
export const FRONT_LAYER_Y = GARDEN_FRONT_Y;

const GATE_W = CELL_W - 26;
const WIRE_SAG = 14;
const SIDE_POST_SPACING = 76; // between the posts of the side fences
const POLE_INSET = 0.3; // poles stand this many cells inside the garden's side edges
const WIRE_HEIGHT = 124; // wire height above the ground

/** The moving part of a gate (the posts and the arch belong to the front layer). */
export function gateLeaf(key: string, x: number, w: number, color: number): Piece {
  const y = GARDEN_FRONT_Y;
  return {
    key: `gate-leaf-${key}`,
    depth: FRONT_LAYER_Y + 0.1,
    bounds: { x: Math.floor(x - w / 2), y: y - 76, w: Math.ceil(w) + 2, h: 78 },
    draw: (g) => drawGate(g, x, y, w, color, [], 'leaf'),
  };
}

const toPts = (pts: { x: number; y: number }[]): Pt[] => pts.map((p): Pt => [p.x, p.y]);

/** The middle of the hole where a yard's house stood. */
export function versusCrater(grid: GardenGrid): { x: number; y: number } {
  return { x: grid.corner(GATE_COL + 0.5, 0).x + 95, y: GARDEN_BACK_Y - CHAIN.house.crater.ry };
}

/** Lawn of one yard (garden + back strip), cell hints and the path from door to gate. */
function drawGround(g: G, grid: GardenGrid, rng: Rng): void {
  const { cols, rows } = grid;
  const at = (c: number, d: number) => grid.pointAt(c, d);
  // whole yard lawn, with a slightly darker back strip behind the garden for depth
  poly(g, toPts([at(0, YARD_DEPTH), at(cols, YARD_DEPTH), at(cols, 0), at(0, 0)]), shade(PAL.grass, 1.12), null);
  poly(g, toPts([at(0, YARD_DEPTH), at(cols, YARD_DEPTH), at(cols, rows * CELL_H), at(0, rows * CELL_H)]), shade(PAL.grass, 1.0), null);
  // hatch strokes
  for (let i = 0; i < 70; i++) {
    const p = at(0.1 + rng.next() * (cols - 0.2), 8 + rng.next() * (YARD_DEPTH - 16));
    g.lineStyle(3, PAL.grassDark, 0.4);
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x - 4, p.y - 11);
    g.moveTo(p.x + 6, p.y);
    g.lineTo(p.x + 8, p.y - 9);
    g.strokePath();
  }
  // subtle checker tint to read the cells
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((c + r) % 2 === 0) poly(g, toPts(grid.cellCorners(c, r)), PAL.grassDark, null, 0, 0.07);
    }
  }
  // path column from the door to the gate
  const top = grid.cellCorners(GATE_COL, 0);
  const bottom = grid.cellCorners(GATE_COL, rows - 1);
  poly(g, toPts([top[0], top[1], bottom[2], bottom[3]]), PAL.sidewalk, null, 0, 0.5);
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
  // grass tufts on the inner grid vertices
  for (let r = 0; r <= rows; r++) {
    for (let c = 1; c < cols; c++) {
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
}

export function drawYards(layers: YardLayers, styles: YardStyle[]): YardAnchors[] {
  const g = layers.ground;
  const n = styles.length;
  const grids = styles.map((_, i) => gardenGrid(yardLeft(n, i)));
  const rngs = styles.map((_, i) => new Rng(100 + i));
  const first = grids[0];
  const totalCols = n * first.cols;

  // 1) lawns
  grids.forEach((grid, i) => drawGround(g, grid, rngs[i]));
  grids.forEach((grid, i) => drawLitter(g, grid, 0, grid.cols, new Rng(200 + i)));

  // 2a) trees stand behind the back fence, in the gaps between the houses (one per yard, at its right boundary)
  grids.forEach((grid, i) => {
    const base = grid.pointAt(grid.cols - 0.15, YARD_DEPTH + 10);
    drawTree(g, base.x, base.y, styles[i].treeKind, 1.05);
  });

  // 2b) back fence across all yards (mostly hidden behind the houses)
  drawFenceRun(g, first.pointAt(0, YARD_DEPTH), first.pointAt(totalCols, YARD_DEPTH));

  // 3) per yard: house, bushes, flowers
  const houses: HouseAnchors[] = [];
  grids.forEach((grid, i) => {
    const style = styles[i];
    const rng = rngs[i];
    const doorX = grid.corner(GATE_COL + 0.5, 0).x;
    // a house shot away is still measured (into a scratch picture), everything else keeps its place around it
    const scratch = style.ruined ? g.scene.make.graphics({}, false) : null;
    const house = drawHouse(scratch ?? g, doorX, GARDEN_BACK_Y, style);
    scratch?.destroy();
    houses.push(house);
    const crater = style.ruined ? versusCrater(grid) : null;
    if (crater) drawCrater(g, crater.x, crater.y, CHAIN.house.crater.rx, CHAIN.house.crater.ry);

    const bushes: [number, number, number][] = [
      [house.x0 - 6, GARDEN_BACK_Y + 3, 26],
      [house.x0 + 146, GARDEN_BACK_Y + 3, 18],
      [house.x1 + HOUSE_DEPTH_DX * 0.55, GARDEN_BACK_Y - HOUSE_DEPTH_DY * 0.55, 22],
    ];
    for (let b = 0; !style.ruined && b < style.bushCount; b++) drawBush(g, bushes[b][0], bushes[b][1], bushes[b][2]);

    const leftPatch = grid.pointAt(0.2, CELL_H * 1.7);
    const rightPatch = grid.pointAt(grid.cols - 0.2, CELL_H * 2.6);
    drawFlowers(g, leftPatch.x + 8, leftPatch.y, style.flowerColors, 4, rng);
    drawFlowers(g, rightPatch.x - 8, rightPatch.y, style.flowerColors, 4, rng);
  });

  // 4) side fences on the yard boundaries (one shared fence between neighbours), back to front. The part next to
  // the drying line and in front of it is drawn after the poles (see 6), split at a post so the joint is hidden
  const sideFences = Array.from({ length: n + 1 }, (_, j) => {
    const back = first.pointAt(j * first.cols, YARD_DEPTH);
    const front = first.pointAt(j * first.cols, 0);
    const spans = Math.round(Math.hypot(front.x - back.x, front.y - back.y) / SIDE_POST_SPACING);
    const split = Math.floor((spans * (lineGroundY(first) - back.y)) / (front.y - back.y)) / spans; // last post behind the poles
    return { back, joint: { x: back.x + (front.x - back.x) * split, y: back.y + (front.y - back.y) * split }, front };
  });
  for (const f of sideFences) drawFenceRun(g, f.back, f.joint, SIDE_POST_SPACING);

  // 5) drying line with poles and pegs
  const lineG = layers.line;
  const anchors: YardAnchors[] = grids.map((grid, i) => {
    // both poles stand inside the garden, in the outer cells of the line row
    const poleXl = grid.corner(POLE_INSET, WIRE_ROW + 0.5).x;
    const poleXr = grid.corner(grid.cols - POLE_INSET, WIRE_ROW + 0.5).x;
    const groundY = lineGroundY(grid);
    const topY = groundY - WIRE_HEIGHT;
    drawPole(lineG, poleXl, topY, groundY);
    drawPole(lineG, poleXr, topY, groundY);
    drawCrank(lineG, poleXr, groundY - CRANK_Y);
    const wireY = (x: number) => topY + 8 + WIRE_SAG * Math.sin((Math.PI * (x - poleXl)) / (poleXr - poleXl));
    const steps = 28;
    g.lineStyle(3, PAL.outline, 0.2); // wire shadow lies on the lawn, under everything
    g.beginPath();
    for (let k = 0; k <= steps; k++) {
      const x = poleXl + ((poleXr - poleXl) * k) / steps;
      if (k === 0) g.moveTo(x + 12, groundY + 4);
      else g.lineTo(x + 12, groundY + 4);
    }
    g.strokePath();
    drawWire(
      lineG,
      Array.from({ length: steps + 1 }, (_, k) => {
        const x = poleXl + ((poleXr - poleXl) * k) / steps;
        return { x, y: wireY(x) };
      }),
    );
    const lineSlots = lineSlotCols().map((col) => {
      const cell = grid.cellCenter(col, WIRE_ROW);
      drawPeg(lineG, cell.x, wireY(cell.x));
      return { col, row: WIRE_ROW, pegX: cell.x, pegY: wireY(cell.x) };
    });
    const gateX = grid.corner(GATE_COL + 0.5, grid.rows).x;
    const gate = gateLeaf(`${styles[i].accentColor.toString(16)}-${Math.round(gateX)}`, gateX, GATE_W, styles[i].accentColor);
    return { grid, door: houses[i].door, window: houses[i].window, houseX: (houses[i].x0 + houses[i].x1) / 2, lineSlots, cover: { x0: poleXl, x1: poleXr, y: topY + 8 }, gate };
  });

  // 6) the front part of the side fences covers the poles standing right behind it
  for (const f of sideFences) drawFenceRun(lineG, f.joint, f.front, SIDE_POST_SPACING);

  // 7) front fences with a gate per yard (drawn last: closest to the viewer)
  const frontG = layers.front;
  grids.forEach((grid) => {
    const gateX = grid.corner(GATE_COL + 0.5, grid.rows).x;
    const y = GARDEN_FRONT_Y;
    drawFenceRun(frontG, grid.corner(0, grid.rows), { x: gateX - GATE_W / 2, y }, 62);
    drawFenceRun(frontG, { x: gateX + GATE_W / 2, y }, grid.corner(grid.cols, grid.rows), 62);
    const style = styles[grids.indexOf(grid)];
    drawGate(frontG, gateX, y, GATE_W, style.accentColor, style.flowerColors, 'frame');
  });

  return anchors;
}
