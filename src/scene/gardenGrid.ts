import { GARDEN_COLS, GARDEN_ROWS, LINE_SLOTS } from '../config';
import { CELL_H, CELL_W, DEPTH_DX_PER_DY, GARDEN_FRONT_MARGIN, GARDEN_FRONT_Y } from './layout';

export interface Point {
  x: number;
  y: number;
}

/**
 * Geometry of one player's garden grid in the oblique projection.
 * Row 0 is the back row (next to the house); row GARDEN_ROWS-1 is next to the front fence.
 * "Edge" coordinates run 0..cols / 0..rows (cell corners), cell coordinates are integers.
 */
export interface GardenGrid {
  cols: number;
  rows: number;
  /** x shift of the grid per row going back. */
  shear: number;
  frontLeftX: number;
  /** Corner point at edge coordinates (c, r); r=0 is the back edge, r=rows the front edge. */
  corner(c: number, r: number): Point;
  cellCenter(col: number, row: number): Point;
  cellCorners(col: number, row: number): [Point, Point, Point, Point];
}

export function gardenGrid(yardLeftX: number): GardenGrid {
  const cols = GARDEN_COLS;
  const rows = GARDEN_ROWS;
  const shear = CELL_H * DEPTH_DX_PER_DY;
  const frontLeftX = yardLeftX + GARDEN_FRONT_MARGIN;
  const corner = (c: number, r: number): Point => ({
    x: frontLeftX + c * CELL_W + (rows - r) * shear,
    y: GARDEN_FRONT_Y - (rows - r) * CELL_H,
  });
  return {
    cols,
    rows,
    shear,
    frontLeftX,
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
