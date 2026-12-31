import Phaser from 'phaser';
import {
  COOP_CHUTE_CELL,
  COOP_COLS,
  COOP_GARDEN_COL,
  COOP_GARDEN_DOOR_ROW,
  COOP_GATE_COL,
  COOP_READY_BASKET_CELL,
  COOP_LAUNDRY_COL,
  COOP_LINE_COLS,
  COOP_ROOM_DOOR_ROW,
  COOP_ROWS,
  COOP_STAIRS_BOTTOM_ROW,
  COOP_STAIRS_COL,
  COOP_STAIRS_TOP_ROW,
  COOP_WASHER_CELL,
  COOP_WIRE_ROWS,
  GAME_WIDTH,
} from '../config';
import { Rng } from '../core/rng';
import { drawCrater } from './drawCrater';
import { drawLitter } from './drawLitter';
import { drawBush, drawCrank, drawFenceRun, drawFlowers, drawGate, drawPeg, drawPole, drawTree, drawWire } from './drawProps';
import { CRANK_Y, gateLeaf, type LineCoverAnchor, type YardAnchors } from './drawYard';
import { gardenGrid, type GardenGrid, type Point } from './gardenGrid';
import { CELL_H, CELL_W, DEPTH_DX_PER_DY, GARDEN_FRONT_Y, YARD_DEPTH } from './layout';
import type { Piece } from './pieces';
import { PAL, shade } from './palette';
import { dashedLine, line, poly, type Pt } from './shapes';

type G = Phaser.GameObjects.Graphics;

/** Where things of the co-op scene are (absolute coordinates). */
export interface CoopAnchors {
  /** The whole shared grid: room, laundry room and garden. */
  grid: GardenGrid;
  /** The garden part alone (for the obstacles, which only happen outside). */
  gardenGrid: GardenGrid;
  /** The awning over each drying line; the crank at the first one works them all. */
  covers: LineCoverAnchor[];
  /** Hanging spots on the lines, in the order of the model's slots (absolute grid columns). */
  lineSlots: { col: number; row: number; pegX: number; pegY: number }[];
  /** Mouth of the laundry chute on the back wall of the room (clothes fall out of it). */
  chute: Point;
  /** The garden seen as one versus yard (garden-relative columns), for the obstacle effects. */
  fx: YardAnchors;
  /** The kids' way home: from the sidewalk through the garden gate and both doors to the foot of the stairs. */
  kidsRoute: Point[];
  /** Point on the stairs `u` of the way up (0: on the floor at the bottom step, 1: on the top step), with the floor y under it (for the depth). */
  stairs: (u: number) => Point & { groundY: number };
  /** Outline of the whole house as seen on the screen. */
  house: Point[];
  /** The inner walls, to be placed with addPiece (they sort with the raccoons). */
  walls: Piece[];
}

const BACK_WALL_H = 190; // outer walls of the house (back and left), full height
const HALF_WALL_H = 40; // the inner walls are half walls, so the raccoons behind them stay visible
const POST_H = 58; // posts at the doorways
const WALL_T = 12; // wall thickness
const SECTION = 0x6b4a33; // the cut edge of walls and floor (doll's house front)
const OUTER_WALL = 0xf4e4b8;
const SLAB_H = 18; // the upper floor's slab over the cut walls
const WIRE_HEIGHT = 124;
const WIRE_SAG = 14;
const POLE_INSET = 0.3;
const FLOOR_WOOD = 0xd9a86c;
const FLOOR_TILE = 0xe6f0f0;
const FLOOR_TILE_DARK = 0xc9dcdf;
const WALLPAPER = 0xf6e7c4;
const WALLPAPER_STRIPE = 0xe9cf9c;
const LAUNDRY_WALL = 0xdcecf2;
const LAUNDRY_TILE_LINE = 0xb5ccd6;

/** Left edge of the co-op grid: the scene (grid plus its shear) is centered on screen. */
export function coopLeft(): number {
  return (GAME_WIDTH - (COOP_COLS * CELL_W + COOP_ROWS * CELL_H * 0.75)) / 2;
}

/** Ground y of the poles of drying line `k` (see COOP_WIRE_ROWS): depth of its layer. */
export function coopLineGroundY(grid: GardenGrid, k = 0): number {
  return grid.cellCenter(0, COOP_WIRE_ROWS[k]).y + 14;
}

const toPts = (pts: Point[]): Pt[] => pts.map((p): Pt => [p.x, p.y]);
const up = (p: Point, h: number): Point => ({ x: p.x, y: p.y - h });

/** Weight of x in the depth of things standing on the floor: at the same ground y, the one more to the right is in front. */
export const DEPTH_X = 1e-5;

/** Depth of a thing standing on the floor at (x, y), `offset` sorting things in the same spot (the raccoons use 0.2). */
export function floorDepth(x: number, y: number, offset = 0): number {
  return y + offset + x * DEPTH_X;
}

/**
 * Depth of the wall piece along column line `c` in row `r`: in front of what stands left of the line in that row
 * (seen from the front right, the wall hides it), behind what stands right of it and in the rows in front.
 */
export function coopWallDepth(grid: GardenGrid, c: number, r: number): number {
  return floorDepth(grid.corner(c, r + 0.5).x, grid.cellCenter(0, r).y, 0.2);
}

/**
 * A half-height wall running into the depth from `a` (back) to `b` (front), `h` high: its right face
 * and a wooden cap rail on top (a deliberate half wall, like a room divider).
 */
function halfWall(g: G, a: Point, b: Point, h: number, color: number, frontEnd = false): void {
  poly(g, toPts([a, b, up(b, h), up(a, h)]), shade(color, 0.92));
  poly(g, toPts([a, b, up(b, 9), up(a, 9)]), shade(color, 0.75), PAL.outline, 2); // skirting
  const cap = (k: number) => ({ x: k, y: 0 });
  const at = (p: Point, dx: number, dh: number) => ({ x: p.x + cap(dx).x, y: p.y - h - dh });
  poly(g, toPts([at(a, -WALL_T, 7), at(b, -WALL_T, 7), at(b, 4, 7), at(a, 4, 7)]), shade(PAL.wood, 1.2), PAL.outline, 2); // rail top
  poly(g, toPts([at(a, 4, 7), at(b, 4, 7), at(b, 4, -1), at(a, 4, -1)]), PAL.wood, PAL.outline, 2); // rail side
  // at the open front of the house the wall is cut: its thickness shows in section
  if (frontEnd) poly(g, toPts([{ x: b.x - WALL_T, y: b.y }, b, up(b, h), { x: b.x - WALL_T, y: b.y - h }]), SECTION, PAL.outline, 2);
}

/** A wooden post at the edge of an opening, a bit taller than the half wall. */
function post(g: G, p: Point, h: number): void {
  poly(g, toPts([{ x: p.x - WALL_T, y: p.y }, { x: p.x + 4, y: p.y }, { x: p.x + 4, y: p.y - h }, { x: p.x - WALL_T, y: p.y - h }]), PAL.wood, PAL.outline, 2);
  poly(g, toPts([{ x: p.x - WALL_T - 3, y: p.y - h }, { x: p.x + 7, y: p.y - h }, { x: p.x + 5, y: p.y - h - 8 }, { x: p.x - WALL_T - 1, y: p.y - h - 8 }]), shade(PAL.wood, 1.2), PAL.outline, 2);
}

/** The inner walls (room | laundry room | garden) split into one piece per row, each sorted on its own. */
function wallPieces(grid: GardenGrid): Piece[] {
  const walls = [
    { c: COOP_LAUNDRY_COL, door: COOP_ROOM_DOOR_ROW, color: WALLPAPER },
    { c: COOP_GARDEN_COL, door: COOP_GARDEN_DOOR_ROW, color: OUTER_WALL },
  ];
  const pieces: Piece[] = [];
  for (const w of walls) {
    for (let r = 0; r < COOP_ROWS; r++) {
      const a = grid.corner(w.c, r);
      const b = grid.corner(w.c, r + 1);
      const draw = (g: G) => {
        if (r === w.door) {
          post(g, a, POST_H);
          post(g, b, POST_H);
        } else {
          halfWall(g, a, b, HALF_WALL_H, w.color, r === COOP_ROWS - 1);
        }
      };
      const x0 = Math.min(a.x, b.x) - WALL_T - 8;
      const x1 = Math.max(a.x, b.x) + 30;
      const y0 = Math.min(a.y, b.y) - POST_H - 20;
      const y1 = Math.max(a.y, b.y) + 4;
      pieces.push({ key: `coop-wall-${w.c}-${r}`, depth: coopWallDepth(grid, w.c, r), bounds: { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) }, draw });
    }
  }
  return pieces;
}

/** Bakes the wall pieces into textures and places them (call after the scene layers). */
/** The outer left wall of the house, full height (we see its inside), cut cleanly at the front like a doll's house. */
function leftWall(g: G, grid: GardenGrid): void {
  const a = grid.corner(0, COOP_ROWS);
  const b = grid.corner(0, 0);
  const h = BACK_WALL_H;
  poly(g, toPts([a, b, up(b, h), up(a, h)]), shade(WALLPAPER, 0.94), null);
  for (let k = 1; k < 12; k++) {
    const p = grid.corner(0, (COOP_ROWS * k) / 12);
    line(g, p.x, p.y - 10, p.x, p.y - h + 4, 5, shade(WALLPAPER_STRIPE, 0.96), 0.8);
  }
  poly(g, toPts([a, b, up(b, 10), up(a, 10)]), shade(PAL.wood, 1.1), PAL.outline, 2); // skirting
  poly(g, toPts([a, b, up(b, h), up(a, h)]), 0, PAL.outline, 4, 0);
  softPoly(g, (k) => [up(a, h), up(b, h), up(b, h - 40 * k), up(a, h - 40 * k)], PAL.outline, 0.16);
  // the cut front edge: the wall's thickness in dark section, and the upper floor's slab over the top
  upperSlab(g, a, b);
  poly(g, toPts([{ x: a.x - WALL_T, y: a.y }, a, up(a, h + SLAB_H), { x: a.x - WALL_T, y: a.y - h - SLAB_H }]), SECTION, PAL.outline, 3);
}

/** The floor of the upper storey, cut off over a wall from `a` to `b`: a slab in dark section with floorboards on top. */
function upperSlab(g: G, a: Point, b: Point): void {
  const h = BACK_WALL_H;
  poly(g, toPts([up(a, h), up(b, h), up(b, h + SLAB_H), up(a, h + SLAB_H)]), SECTION, PAL.outline, 2);
  poly(g, toPts([up(a, h + SLAB_H - 5), up(b, h + SLAB_H - 5), up(b, h + SLAB_H), up(a, h + SLAB_H)]), PAL.wood, PAL.outline, 2);
}

/** The silhouette of the cut-open house: the floor, the left and the back wall with the slab over them. */
function houseOutline(grid: GardenGrid): Point[] {
  const h = BACK_WALL_H + SLAB_H;
  const [fl, bl, br, fr] = [grid.corner(0, COOP_ROWS), grid.corner(0, 0), grid.corner(COOP_GARDEN_COL, 0), grid.corner(COOP_GARDEN_COL, COOP_ROWS)];
  return [{ x: fl.x - WALL_T, y: fl.y + 8 }, up({ x: fl.x - WALL_T, y: fl.y }, h), up(fl, h), up(bl, h), up(br, h), br, fr, { x: fr.x, y: fr.y + 8 }];
}

/** The front edge of the house floor: the cut floor slab in section, so the open front reads as deliberate. */
function frontEdge(g: G, grid: GardenGrid): void {
  const a = grid.corner(0, COOP_ROWS);
  const b = grid.corner(COOP_GARDEN_COL, COOP_ROWS);
  poly(g, toPts([{ x: a.x - WALL_T, y: a.y }, b, { x: b.x, y: b.y + 8 }, { x: a.x - WALL_T, y: a.y + 8 }]), SECTION, PAL.outline, 2);
}

/** A small potted plant standing at (x, y) (bottom of the pot). */
function pottedPlant(g: G, x: number, y: number, k: number): void {
  for (const [dx, dy, r] of [[-9, -30, 10], [8, -34, 11], [0, -44, 10], [-2, -26, 9]]) {
    g.fillStyle(PAL.grass, 1).fillCircle(x + dx * k, y + dy * k, r * k);
    g.lineStyle(2, PAL.outline, 1).strokeCircle(x + dx * k, y + dy * k, r * k);
  }
  poly(g, [[x - 12 * k, y - 20 * k], [x + 12 * k, y - 20 * k], [x + 9 * k, y], [x - 9 * k, y]], PAL.coral, PAL.outline, 2);
}

/** An oval rug lying on the floor, centered on the grid point (c, r), `w` x `d` cells. */
function rug(g: G, grid: GardenGrid, c: number, r: number, w: number, d: number, colors: number[]): void {
  colors.forEach((color, k) => {
    const s = 1 - k * 0.16;
    const pts = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return grid.corner(c + Math.cos(a) * (w / 2) * s, r + Math.sin(a) * (d / 2) * s);
    });
    poly(g, toPts(pts), color, k === 0 ? PAL.outline : null, 2);
  });
}

/** A striped bath mat on the floor between the grid points (c0, r0) and (c1, r1). */
function mat(g: G, grid: GardenGrid, c0: number, r0: number, c1: number, r1: number, color: number): void {
  poly(g, toPts([grid.corner(c0, r0), grid.corner(c1, r0), grid.corner(c1, r1), grid.corner(c0, r1)]), color, PAL.outline, 2);
  for (let k = 1; k < 4; k++) {
    const c = c0 + ((c1 - c0) * k) / 4;
    const p = grid.corner(c, r0 + 0.05);
    const q = grid.corner(c, r1 - 0.05);
    line(g, p.x, p.y, q.x, q.y, 3, 0xffffff, 0.6);
  }
}

/** A round wall clock on the back wall: a short wooden drum sticking out, with the face in front. */
function wallClock(g: G, x: number, y: number): void {
  const d = 9; // how far it sticks out
  const fx = x - d * 0.75;
  const fy = y + d;
  g.fillStyle(PAL.outline, 0.18).fillCircle(x + 6, y + 4, 22); // shadow on the wall
  g.fillStyle(PAL.woodDark, 1).fillCircle(x, y, 20);
  g.lineStyle(3, PAL.outline, 1).strokeCircle(x, y, 20);
  // the drum's side: the band between the back and the front circle
  poly(g, [[x + 14, y - 14], [fx + 14, fy - 14], [fx - 14, fy + 14], [x - 14, y + 14]], PAL.woodDark, null);
  g.fillStyle(PAL.wood, 1).fillCircle(fx, fy, 20);
  g.lineStyle(3, PAL.outline, 1).strokeCircle(fx, fy, 20);
  g.fillStyle(0xffffff, 1).fillCircle(fx, fy, 15);
  g.lineStyle(2, PAL.outline, 1).strokeCircle(fx, fy, 15);
  line(g, fx, fy, fx, fy - 10, 3, PAL.outline);
  line(g, fx, fy, fx + 8, fy + 3, 3, PAL.outline);
  g.fillStyle(PAL.outline, 1).fillCircle(fx, fy, 2.5);
}

/**
 * A box sticking out of the back wall: `x0`..`x1` along the wall, from `d0` to `d1` px out of it, `h` high,
 * its bottom at `yBase` on the wall. Shows the front, the top and the right side (like the stations).
 */
function wallBox(g: G, x0: number, x1: number, yBase: number, d0: number, d1: number, h: number, color: number): void {
  const p = (x: number, d: number, hh: number): [number, number] => [x - d * DEPTH_DX_PER_DY, yBase + d - hh];
  poly(g, [p(x1, d0, 0), p(x1, d1, 0), p(x1, d1, h), p(x1, d0, h)], shade(color, 0.75), PAL.outline, 2); // right side
  poly(g, [p(x0, d0, h), p(x1, d0, h), p(x1, d1, h), p(x0, d1, h)], shade(color, 1.15), PAL.outline, 2); // top
  poly(g, [p(x0, d1, 0), p(x1, d1, 0), p(x1, d1, h), p(x0, d1, h)], color, PAL.outline, 2); // front
}

const STAIRS_STEPS = 10;
const STAIRS_H = BACK_WALL_H - 8; // the top step, just under the top of the walls (the upper floor is cut off)
const STAIRS_PATH_C = COOP_STAIRS_COL + 0.48; // where the kids walk up
const STAIRS_FRONT = COOP_STAIRS_BOTTOM_ROW + 1; // grid row line of the bottom step's front

/** Point on the stairs `u` of the way up (see CoopAnchors.stairs). */
function stairsAt(grid: GardenGrid, u: number): Point & { groundY: number } {
  const r = STAIRS_FRONT - u * (STAIRS_FRONT - COOP_STAIRS_TOP_ROW);
  const floor = grid.corner(STAIRS_PATH_C, r);
  return { ...up(floor, u * STAIRS_H), groundY: floor.y };
}

/** Wooden stairs along the left wall of the room, from the open front up to the cut-off upper floor, with a handrail. */
function stairs(g: G, grid: GardenGrid): void {
  const c0 = COOP_STAIRS_COL + 0.04;
  const c1 = COOP_STAIRS_COL + 0.92;
  const rise = STAIRS_H / STAIRS_STEPS;
  const run = (STAIRS_FRONT - COOP_STAIRS_TOP_ROW) / STAIRS_STEPS;
  const at = (c: number, r: number, h: number) => up(grid.corner(c, r), h);
  const wood = shade(PAL.wood, 1.18);
  // the side under the steps
  poly(g, toPts([at(c1, STAIRS_FRONT, 0), at(c1, COOP_STAIRS_TOP_ROW, 0), at(c1, COOP_STAIRS_TOP_ROW, STAIRS_H), at(c1, STAIRS_FRONT - run, rise)]), shade(PAL.wood, 0.78), PAL.outline, 3);
  for (let k = STAIRS_STEPS - 1; k >= 0; k--) {
    const rf = STAIRS_FRONT - k * run;
    const rb = rf - run;
    const h = (k + 1) * rise;
    poly(g, toPts([at(c0, rf, h - rise), at(c1, rf, h - rise), at(c1, rf, h), at(c0, rf, h)]), PAL.wood, PAL.outline, 2); // riser
    poly(g, toPts([at(c0, rf, h), at(c1, rf, h), at(c1, rb, h), at(c0, rb, h)]), wood, PAL.outline, 2); // tread
    // the sawtooth edge on the side
    poly(g, toPts([at(c1, rf, h - rise), at(c1, rf, h), at(c1, rb, h), at(c1, rf - run * 0, h - rise)]), shade(PAL.wood, 0.78), null);
  }
  // handrail on posts
  const railH = 46;
  for (let k = 0; k <= STAIRS_STEPS; k += 3) {
    const r = STAIRS_FRONT - (k + 0.5) * run;
    const h = Math.min(STAIRS_STEPS, k + 1) * rise;
    const p = at(c1 - 0.06, r, h);
    poly(g, toPts([{ x: p.x - 3, y: p.y }, { x: p.x + 3, y: p.y }, { x: p.x + 3, y: p.y - railH }, { x: p.x - 3, y: p.y - railH }]), PAL.woodDark, PAL.outline, 1.5);
  }
  const r0 = at(c1 - 0.06, STAIRS_FRONT - 0.5 * run, rise + railH);
  const r1 = at(c1 - 0.06, COOP_STAIRS_TOP_ROW + 0.5 * run, STAIRS_H + railH);
  line(g, r0.x, r0.y, r1.x, r1.y, 9, PAL.outline);
  line(g, r0.x, r0.y, r1.x, r1.y, 5, PAL.woodDark);
}

/** Things that make the house cozy: rugs, a plant, a clock (none of them on a cell that matters). */
function houseDecor(g: G, grid: GardenGrid): void {
  rug(g, grid, 2, 2.55, 1.5, 1.1, [PAL.coral, PAL.mustard, PAL.coral]);
  mat(g, grid, COOP_WASHER_CELL[0] + 0.15, 1.15, COOP_WASHER_CELL[0] + 0.85, 1.55, PAL.teal);
  const clock = grid.corner(COOP_LAUNDRY_COL + 0.55, 0);
  wallClock(g, clock.x, clock.y - 150);
}

/** Wooden floorboards of a cell range. */
function woodFloor(g: G, grid: GardenGrid, c0: number, c1: number): void {
  poly(g, toPts([grid.corner(c0, 0), grid.corner(c1, 0), grid.corner(c1, COOP_ROWS), grid.corner(c0, COOP_ROWS)]), FLOOR_WOOD, null);
  for (let k = 1; k < (c1 - c0) * 3; k++) {
    const c = c0 + k / 3;
    const a = grid.corner(c, 0);
    const b = grid.corner(c, COOP_ROWS);
    line(g, a.x, a.y, b.x, b.y, 2, shade(FLOOR_WOOD, 0.82), 0.8);
  }
  // plank joints, staggered
  for (let k = 0; k < (c1 - c0) * 3; k++) {
    const c = c0 + (k + 0.5) / 3;
    for (const r of k % 2 ? [1.3, 3.1] : [0.6, 2.2]) {
      const p = grid.corner(c - 1 / 6, r);
      const q = grid.corner(c + 1 / 6, r);
      line(g, p.x, p.y, q.x, q.y, 2, shade(FLOOR_WOOD, 0.75), 0.8);
    }
  }
}

/** Light checkered tiles of a cell range (two tiles per cell side). */
function tileFloor(g: G, grid: GardenGrid, c0: number, c1: number): void {
  poly(g, toPts([grid.corner(c0, 0), grid.corner(c1, 0), grid.corner(c1, COOP_ROWS), grid.corner(c0, COOP_ROWS)]), FLOOR_TILE, null);
  for (let r = 0; r < COOP_ROWS * 2; r++) {
    for (let c = 0; c < (c1 - c0) * 2; c++) {
      if ((r + c) % 2) continue;
      const cc = c0 + c / 2;
      const rr = r / 2;
      poly(g, toPts([grid.corner(cc, rr), grid.corner(cc + 0.5, rr), grid.corner(cc + 0.5, rr + 0.5), grid.corner(cc, rr + 0.5)]), FLOOR_TILE_DARK, null, 0, 0.7);
    }
  }
}

/** Garden lawn of a cell range, with the back strip, hatching and faint cell lines (like the versus gardens). */
function lawn(g: G, grid: GardenGrid, c0: number, c1: number, rng: Rng): void {
  const at = (c: number, d: number) => grid.pointAt(c, d);
  poly(g, toPts([at(c0, YARD_DEPTH), at(c1, YARD_DEPTH), at(c1, 0), at(c0, 0)]), shade(PAL.grass, 1.12), null);
  poly(g, toPts([at(c0, COOP_ROWS * CELL_H), at(c1, COOP_ROWS * CELL_H), at(c1, 0), at(c0, 0)]), PAL.grass, null);
  for (let i = 0; i < 60; i++) {
    const p = at(c0 + 0.1 + rng.next() * (c1 - c0 - 0.2), 8 + rng.next() * (YARD_DEPTH - 16));
    g.lineStyle(3, PAL.grassDark, 0.4).beginPath().moveTo(p.x, p.y).lineTo(p.x - 4, p.y - 11).moveTo(p.x + 6, p.y).lineTo(p.x + 8, p.y - 9).strokePath();
  }
  for (let r = 0; r < COOP_ROWS; r++) {
    for (let c = c0; c < c1; c++) if ((c + r) % 2 === 0) poly(g, toPts(grid.cellCorners(c, r)), PAL.grassDark, null, 0, 0.07);
  }
  for (let c = c0 + 1; c < c1; c++) {
    const a = grid.corner(c, 0);
    const b = grid.corner(c, COOP_ROWS);
    dashedLine(g, a.x, a.y, b.x, b.y, 12, 16, 3, PAL.grassDark, 0.38);
  }
  for (let r = 1; r < COOP_ROWS; r++) {
    const a = grid.corner(c0, r);
    const b = grid.corner(c1, r);
    dashedLine(g, a.x, a.y, b.x, b.y, 12, 16, 3, PAL.grassDark, 0.38);
  }
}

/** Faint dashed cell lines on the house floor, so the cells read like in the garden. */
function floorCells(g: G, grid: GardenGrid, c0: number, c1: number, color: number): void {
  for (let c = c0 + 1; c < c1; c++) {
    const a = grid.corner(c, 0);
    const b = grid.corner(c, COOP_ROWS);
    dashedLine(g, a.x, a.y, b.x, b.y, 10, 14, 2, color, 0.45);
  }
  for (let r = 1; r < COOP_ROWS; r++) {
    const a = grid.corner(c0, r);
    const b = grid.corner(c1, r);
    dashedLine(g, a.x, a.y, b.x, b.y, 10, 14, 2, color, 0.45);
  }
}

/** Soft band: the same polygon drawn a few times, growing, each time fainter (a cheap blurred shadow). */
function softPoly(g: G, make: (grow: number) => Point[], color: number, alpha: number, steps = 3): void {
  for (let k = steps; k >= 1; k--) poly(g, toPts(make(k / steps)), color, null, 0, alpha / steps);
}

/**
 * Light comes from the back left (through the upper floor's windows), so shadows fall to the front and right:
 * along the back wall and the left wall, right of the half walls and the stairs, under the stations.
 * Drawn on the floor, before the walls and the furniture.
 */
function houseShadows(g: G, grid: GardenGrid): void {
  const ink = PAL.outline;
  const at = (c: number, r: number) => grid.corner(c, r);
  // along the back wall and the left wall
  softPoly(g, (k) => [at(0, 0), at(COOP_GARDEN_COL, 0), at(COOP_GARDEN_COL, 0.45 * k), at(0, 0.45 * k)], ink, 0.22);
  softPoly(g, (k) => [at(0, 0), at(0.35 * k, 0), at(0.35 * k, COOP_ROWS), at(0, COOP_ROWS)], ink, 0.2);
  // right of the stairs (the higher, the longer)
  softPoly(g, (k) => [at(0.92, STAIRS_FRONT), at(0.92, COOP_STAIRS_TOP_ROW), at(0.92 + 0.55 * k, COOP_STAIRS_TOP_ROW), at(0.92 + 0.12 * k, STAIRS_FRONT)], ink, 0.22);
  // right of the inner walls (not in the doorways)
  for (const [c, door] of [[COOP_LAUNDRY_COL, COOP_ROOM_DOOR_ROW], [COOP_GARDEN_COL, COOP_GARDEN_DOOR_ROW]]) {
    for (let r = 0; r < COOP_ROWS; r++) {
      if (r === door) continue;
      softPoly(g, (k) => [at(c, r), at(c + 0.2 * k, r + 0.08 * k), at(c + 0.2 * k, r + 1), at(c, r + 1)], ink, 0.18);
    }
  }
  // under the stations: a soft blot falling to the front right of their footprint
  const blot = ([col, row]: readonly [number, number], w: number, d: number) =>
    softPoly(g, (k) => {
      const grow = 0.08 * k;
      return [at(col + 0.5 - w / 2 - grow * 0.5, row + 1 - d), at(col + 0.5 + w / 2 + grow * 2, row + 1 - d), at(col + 0.5 + w / 2 + grow * 2, row + 1 + grow), at(col + 0.5 - w / 2, row + 1 + grow)];
    }, ink, 0.26);
  blot(COOP_WASHER_CELL, 0.95, 0.5);
  blot(COOP_READY_BASKET_CELL, 0.9, 0.5);
}

/** Daylight from the room window lying on the floor in front of it. */
function windowLight(g: G, grid: GardenGrid): void {
  const c = COOP_CHUTE_CELL[0] + 1.35;
  const at = (dc: number, r: number) => grid.corner(c + dc, r);
  softPoly(g, (k) => [at(-0.38 - 0.05 * k, 0.05), at(0.38 + 0.05 * k, 0.05), at(0.6 + 0.08 * k, 1.1 + 0.1 * k), at(-0.15 - 0.08 * k, 1.1 + 0.1 * k)], 0xfff6d8, 0.3);
}

/** Back wall of the house (behind row 0) with wallpaper, a window, tiles in the laundry room, the chute and the roof. */
function backWall(g: G, grid: GardenGrid): Point {
  const bl = grid.corner(0, 0);
  const bm = grid.corner(COOP_LAUNDRY_COL, 0);
  const br = grid.corner(COOP_GARDEN_COL, 0);
  const top = BACK_WALL_H;
  // room wallpaper with stripes, laundry room tiles
  poly(g, toPts([bl, bm, up(bm, top), up(bl, top)]), WALLPAPER);
  for (let x = bl.x + 18; x < bm.x - 4; x += 22) line(g, x, bl.y - 4, x, bl.y - top + 4, 5, WALLPAPER_STRIPE, 0.8);
  poly(g, toPts([bm, br, up(br, top), up(bm, top)]), LAUNDRY_WALL);
  for (let y = bm.y - 24; y > bm.y - top; y -= 24) line(g, bm.x + 3, y, br.x - 3, y, 2, LAUNDRY_TILE_LINE, 0.9);
  for (let x = bm.x + 24; x < br.x; x += 24) line(g, x, bm.y - 3, x, bm.y - top + 3, 2, LAUNDRY_TILE_LINE, 0.6);
  poly(g, toPts([bl, br, up(br, top), up(bl, top)]), 0, PAL.outline, 4, 0);
  line(g, bm.x, bm.y, bm.x, bm.y - top, 3, PAL.outline);
  // skirting board
  poly(g, toPts([bl, br, up(br, 10), up(bl, 10)]), shade(PAL.wood, 1.1), PAL.outline, 2);
  // soft shade under the slab and in the corner with the left wall
  softPoly(g, (k) => [up(bl, top), up(br, top), up(br, top - 40 * k), up(bl, top - 40 * k)], PAL.outline, 0.16);
  softPoly(g, (k) => [bl, { x: bl.x + 60 * k, y: bl.y }, { x: bl.x + 60 * k, y: bl.y - top }, up(bl, top)], PAL.outline, 0.14);
  // the upper floor is cut off: the floor slab over the wall in section, and the wall's end toward the garden
  upperSlab(g, bl, br);
  poly(g, toPts([br, { x: br.x + WALL_T * 0.75, y: br.y - WALL_T }, { x: br.x + WALL_T * 0.75, y: br.y - WALL_T - top - SLAB_H }, up(br, top + SLAB_H)]), SECTION, PAL.outline, 2);

  // room window with curtains
  const wx = grid.corner(COOP_CHUTE_CELL[0] + 1.35, 0).x;
  const wy = bl.y - 120;
  poly(g, [[wx - 40, wy - 44], [wx + 40, wy - 44], [wx + 40, wy + 40], [wx - 40, wy + 40]], 0xcfe9ee, PAL.outline, 4);
  line(g, wx, wy - 44, wx, wy + 40, 4, PAL.outline);
  line(g, wx - 40, wy, wx + 40, wy, 4, PAL.outline);
  g.fillStyle(0xffffff, 0.35).fillRect(wx - 34, wy - 38, 10, 30);
  poly(g, [[wx - 50, wy - 52], [wx - 26, wy - 52], [wx - 34, wy + 50], [wx - 54, wy + 50]], PAL.coral, PAL.outline, 3);
  poly(g, [[wx + 26, wy - 52], [wx + 50, wy - 52], [wx + 54, wy + 50], [wx + 34, wy + 50]], PAL.coral, PAL.outline, 3);
  line(g, wx - 56, wy - 54, wx + 56, wy - 54, 5, PAL.woodDark);
  poly(g, [[wx - 46, wy + 40], [wx + 46, wy + 40], [wx + 46, wy + 47], [wx - 46, wy + 47]], PAL.wood, PAL.outline, 2); // window sill
  pottedPlant(g, wx + 18, wy + 40, 0.8);

  // shelf with stacks of towels in the laundry room, sticking out of the wall
  const sx = grid.corner(COOP_GARDEN_COL - 0.85, 0).x;
  const sy = bl.y - 128;
  softPoly(g, (k) => [{ x: sx - 50, y: sy + 8 }, { x: sx + 54, y: sy + 8 }, { x: sx + 54 + 8 * k, y: sy + 30 + 10 * k }, { x: sx - 50, y: sy + 24 + 10 * k }], PAL.outline, 0.18); // its shadow on the wall
  for (const dx of [-34, 34]) {
    wallBox(g, sx + dx - 3, sx + dx + 3, sy + 26, 0, 20, 26, PAL.woodDark); // brackets
  }
  wallBox(g, sx - 50, sx + 50, sy + 7, 0, 30, 7, PAL.wood);
  [[-30, PAL.teal, 2], [-2, 0xf4d9a6, 3], [26, PAL.coral, 2]].forEach(([dx, color, n]) => {
    for (let k = 0; k < n; k++) {
      const x = sx + dx - 2 * (k % 2);
      wallBox(g, x - 12, x + 12, sy - k * 9, 4, 24, 9, k % 2 ? shade(color, 0.92) : color);
    }
  });

  // laundry chute: a metal pipe coming down from the floor above, ending in a hatch near the floor
  const cx = grid.corner(COOP_CHUTE_CELL[0] + 0.5, 0).x;
  const mouth = { x: cx, y: bl.y - 52 };
  poly(g, [[cx - 22, bl.y - top], [cx + 22, bl.y - top], [cx + 22, mouth.y - 18], [cx - 22, mouth.y - 18]], 0xb4bec6, PAL.outline, 3);
  g.fillStyle(0xf2f6f8, 1).fillRect(cx - 18, bl.y - top + 2, 5, mouth.y - 20 - (bl.y - top));
  for (let y = bl.y - top + 30; y < mouth.y - 24; y += 34) line(g, cx - 22, y, cx + 22, y, 3, shade(0xb4bec6, 0.7));
  poly(g, [[cx - 32, mouth.y - 22], [cx + 32, mouth.y - 22], [cx + 28, mouth.y + 10], [cx - 28, mouth.y + 10]], shade(0xb4bec6, 0.85), PAL.outline, 3);
  poly(g, [[cx - 22, mouth.y - 14], [cx + 22, mouth.y - 14], [cx + 20, mouth.y + 4], [cx - 20, mouth.y + 4]], 0x3a3f44, PAL.outline, 2);
  return mouth;
}

/** One drying line with its pegs, drawn into its own layer (the shadow onto the ground); `crank`: on its right pole. */
function dryingLine(g: G, lineG: G, grid: GardenGrid, k: number, crank: boolean): { cover: LineCoverAnchor; slots: CoopAnchors['lineSlots'] } {
  const row = COOP_WIRE_ROWS[k];
  const x0 = grid.corner(COOP_GARDEN_COL + 1, row + 0.5).x;
  const x1 = grid.corner(COOP_LINE_COLS[COOP_LINE_COLS.length - 1] + 1.5 - POLE_INSET, row + 0.5).x;
  const groundY = coopLineGroundY(grid, k);
  const topY = groundY - WIRE_HEIGHT;
  drawPole(lineG, x0, topY, groundY);
  drawPole(lineG, x1, topY, groundY);
  if (crank) drawCrank(lineG, x1, groundY - CRANK_Y);
  const wireY = (x: number) => topY + 8 + WIRE_SAG * Math.sin((Math.PI * (x - x0)) / (x1 - x0));
  const steps = 28;
  const pts = Array.from({ length: steps + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / steps;
    return { x, y: wireY(x) };
  });
  g.lineStyle(3, PAL.outline, 0.2).beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x + 12, groundY + 4) : g.moveTo(p.x + 12, groundY + 4)));
  g.strokePath();
  drawWire(lineG, pts);
  const slots = COOP_LINE_COLS.map((col) => {
    const { x } = grid.cellCenter(col, row);
    drawPeg(lineG, x, wireY(x));
    return { col, row, pegX: x, pegY: wireY(x) };
  });
  return { cover: { x0, x1, y: topY + 8 }, slots };
}

/** Draws the static co-op scene into the layers (`lineLayers`: one per drying line) and returns where things are. */
/** The middle of the hole where the co-op house stood. */
export function coopCrater(grid: GardenGrid): Point {
  return grid.corner(COOP_GARDEN_COL / 2, COOP_ROWS / 2);
}

export function drawCoopScene(layers: { ground: G; front: G }, lineLayers: G[], ruined = false): CoopAnchors {
  const g = layers.ground;
  const left = coopLeft();
  const grid = gardenGrid(left, COOP_COLS, COOP_ROWS);
  const garden = gardenGrid(left + COOP_GARDEN_COL * CELL_W, COOP_COLS - COOP_GARDEN_COL, COOP_ROWS);
  const rng = new Rng(77);

  // the yard: lawn behind the whole house too, the back fence and trees behind it (the house hides most of them), flowers
  const strip = (c: number, d: number) => grid.pointAt(c, d);
  poly(g, toPts([strip(0, YARD_DEPTH), strip(COOP_GARDEN_COL, YARD_DEPTH), strip(COOP_GARDEN_COL, COOP_ROWS * CELL_H), strip(0, COOP_ROWS * CELL_H)]), shade(PAL.grass, 1.12), null);
  drawTree(g, strip(1.4, YARD_DEPTH + 14).x, strip(1.4, YARD_DEPTH + 14).y, 'pine', 1.1);
  drawTree(g, strip(4.2, YARD_DEPTH + 14).x, strip(4.2, YARD_DEPTH + 14).y, 'birch', 1);
  drawFenceRun(g, strip(0, YARD_DEPTH), strip(COOP_GARDEN_COL, YARD_DEPTH));
  drawFenceRun(g, strip(0, YARD_DEPTH), strip(0, COOP_ROWS * CELL_H), 76);
  lawn(g, grid, COOP_GARDEN_COL, COOP_COLS, rng);
  drawLitter(g, grid, COOP_GARDEN_COL, COOP_COLS, new Rng(200));
  drawTree(g, grid.pointAt(COOP_COLS - 0.6, YARD_DEPTH + 10).x, grid.pointAt(COOP_COLS - 0.6, YARD_DEPTH + 10).y, 'apple', 1.05);
  drawTree(g, grid.pointAt(COOP_GARDEN_COL + 1.6, YARD_DEPTH + 10).x, grid.pointAt(COOP_GARDEN_COL + 1.6, YARD_DEPTH + 10).y, 'oak', 0.95);
  drawFenceRun(g, grid.pointAt(COOP_GARDEN_COL, YARD_DEPTH), grid.pointAt(COOP_COLS, YARD_DEPTH));
  drawFenceRun(g, grid.pointAt(COOP_COLS, YARD_DEPTH), grid.pointAt(COOP_COLS, 0), 76);
  const patch = grid.pointAt(COOP_COLS - 0.2, CELL_H * 2.6);
  drawFlowers(g, patch.x - 8, patch.y, [PAL.coral, 0xffffff, PAL.mustard], 4, rng);
  drawBush(g, grid.pointAt(COOP_COLS - 0.3, YARD_DEPTH - 20).x, grid.pointAt(COOP_COLS - 0.3, YARD_DEPTH - 20).y, 22);

  // a house shot away is still measured (into a scratch picture); a crater is left of it
  const scratch = ruined ? g.scene.make.graphics({}, false) : null;
  // house: floors, back wall, walls cut down low
  woodFloor(scratch ?? g, grid, 0, COOP_LAUNDRY_COL);
  tileFloor(scratch ?? g, grid, COOP_LAUNDRY_COL, COOP_GARDEN_COL);
  floorCells(scratch ?? g, grid, 0, COOP_LAUNDRY_COL, shade(FLOOR_WOOD, 0.6));
  floorCells(scratch ?? g, grid, COOP_LAUNDRY_COL, COOP_GARDEN_COL, LAUNDRY_TILE_LINE);
  windowLight(scratch ?? g, grid);
  houseShadows(scratch ?? g, grid);
  const chute = backWall(scratch ?? g, grid);
  leftWall(scratch ?? g, grid);
  houseDecor(scratch ?? g, grid);
  stairs(scratch ?? g, grid);
  frontEdge(scratch ?? g, grid);
  scratch?.destroy();
  if (ruined) {
    const { x, y } = coopCrater(grid);
    drawCrater(g, x, y, COOP_GARDEN_COL * CELL_W * 0.5, COOP_ROWS * CELL_H * 0.46);
  }
  const gardenDoor = grid.corner(COOP_GARDEN_COL, COOP_GARDEN_DOOR_ROW + 0.5);

  // drying lines in the garden, one behind the other
  const lines = lineLayers.map((lineG, k) => dryingLine(g, lineG, grid, k, k === 0));
  const lineSlots = lines.flatMap((l) => l.slots);

  // front: the garden fence with a gate (the house is open to the front, like a doll's house)
  const front = layers.front;
  const fy = GARDEN_FRONT_Y;
  const gateX = grid.corner(COOP_GATE_COL + 0.5, COOP_ROWS).x;
  const gateW = CELL_W - 26;
  drawFenceRun(front, grid.corner(COOP_GARDEN_COL, COOP_ROWS), { x: gateX - gateW / 2, y: fy }, 62);
  drawFenceRun(front, { x: gateX + gateW / 2, y: fy }, grid.corner(COOP_COLS, COOP_ROWS), 62);
  drawGate(front, gateX, fy, gateW, PAL.teal, [PAL.coral, 0xffffff], 'frame');
  const gate = gateLeaf('coop', gateX, gateW, PAL.teal);

  // the kids' way: gate, garden, garden door, laundry room, room door, around to the front of the stairs
  const gateCol = COOP_GATE_COL + 0.5;
  const gardenRow = COOP_GARDEN_DOOR_ROW + 0.5;
  const roomRow = COOP_ROOM_DOOR_ROW + 0.5;
  const kidsRoute = [
    grid.corner(gateCol, COOP_ROWS),
    grid.corner(gateCol, gardenRow),
    grid.corner(COOP_GARDEN_COL + 0.4, gardenRow),
    grid.corner(COOP_GARDEN_COL - 0.5, gardenRow),
    grid.corner(COOP_GARDEN_COL - 0.7, roomRow),
    grid.corner(COOP_LAUNDRY_COL + 0.4, roomRow),
    grid.corner(COOP_LAUNDRY_COL - 0.5, roomRow),
    grid.corner(1.3, roomRow + 0.1),
    grid.corner(STAIRS_PATH_C, STAIRS_FRONT + 0.4),
    stairsAt(grid, 0),
  ];

  const fx: YardAnchors = {
    grid: garden,
    door: { x: gardenDoor.x, y: gardenDoor.y - 60, w: 0, h: 0 },
    window: { x: gardenDoor.x, y: gardenDoor.y - 60 },
    houseX: garden.corner(garden.cols / 2, COOP_ROWS).x,
    lineSlots: lineSlots.map((s) => ({ ...s, col: s.col - COOP_GARDEN_COL })),
    cover: lines[0].cover,
    gate,
  };
  return { grid, gardenGrid: garden, covers: lines.map((l) => l.cover), lineSlots, chute, fx, kidsRoute, stairs: (u) => stairsAt(grid, u), walls: ruined ? [] : wallPieces(grid), house: houseOutline(grid) };
}
