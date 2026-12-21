import { GARDEN_COLS, GARDEN_ROWS, LINE_SLOTS } from '../config';
import { CELL_H, CELL_W, DEPTH_DX_PER_DY, GARDEN_FRONT_Y } from './layout';

export interface Point {
  x: number;
  y: number;
}

/**
 * Geometry of one yard's garden grid in the oblique projection.
 * Row 0 is the back row (next to the house); row GARDEN_ROWS-1 is next to the front fence.
 * Corner coordinates run 0..cols / 0..rows (r=0 back edge, r=rows front edge).
 */
export interface GardenGrid {
  cols: number;
  rows: number;
  /** x shift of the grid per row going back. */
  shear: number;
  /** Front-left x of the yard. */
  leftX: number;
  /** Point on the ground at column coordinate c, `depth` px behind the front fence line. */
  pointAt(c: number, depth: number): Point;
  /** Corner point at (c, r). */
  corner(c: number, r: number): Point;
  cellCenter(col: number, row: number): Point;
  cellCorners(col: number, row: number): [Point, Point, Point, Point];
}

/** Grid of `cols` x `rows` cells with its front-left corner at `leftX` (default: one versus garden). */
export function gardenGrid(leftX: number, cols = GARDEN_COLS, rows = GARDEN_ROWS): GardenGrid {
  const pointAt = (c: number, depth: number): Point => ({
    x: leftX + c * CELL_W + depth * DEPTH_DX_PER_DY,
    y: GARDEN_FRONT_Y - depth,
  });
  const corner = (c: number, r: number): Point => pointAt(c, (rows - r) * CELL_H);
  return {
    cols,
    rows,
    shear: CELL_H * DEPTH_DX_PER_DY,
    leftX,
    pointAt,
    corner,
    cellCenter: (col, row) => corner(col + 0.5, row + 0.5),
    cellCorners: (col, row) => [corner(col, row), corner(col + 1, row), corner(col + 1, row + 1), corner(col, row + 1)],
  };
}

/** Columns (in the wire row) where clothes can be hung, spread evenly. */
export function lineSlotCols(): number[] {
  return Array.from({ length: LINE_SLOTS }, (_, s) =>
    Math.min(GARDEN_COLS - 1, Math.floor(((s + 1) * GARDEN_COLS) / (LINE_SLOTS + 1))),
  );
}
