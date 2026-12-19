import { GAME_HEIGHT, GAME_WIDTH, GARDEN_COLS, GARDEN_ROWS } from '../config';

// Vertical layout of the scene (1920x1080). Tweak freely.
export const HUD_HEIGHT = 80;
export const HORIZON_Y = 330; // base of the far hills
export const FENCE_Y = 850; // top of the sidewalk, just in front of the front fence
export const SIDEWALK_TOP_Y = FENCE_Y;
export const ROAD_TOP_Y = 880;
export const ROAD_BOTTOM_Y = 1030;
export const BOTTOM_STRIP_Y = ROAD_BOTTOM_Y;

// ---- Oblique projection shared by house, garden, fence and street ----
// Depth goes up and to the right: moving 1 px "back" moves DEPTH_DX_PER_DY px right.
export const DEPTH_DX_PER_DY = 0.75;

// ---- Garden cells and yards ----
// A yard is the whole fenced area of one player: the garden grid plus a thin strip behind the house.
// Neighbouring yards touch and share one fence.
export const CELL_W = 100;
export const CELL_H = 70;
export const GARDEN_FRONT_Y = FENCE_Y - 8; // front edge of the grid = front fence line
export const GARDEN_BACK_Y = GARDEN_FRONT_Y - GARDEN_ROWS * CELL_H; // back edge of the grid, house stands here
export const BACK_STRIP_DEPTH = 80; // lawn behind the house, up to the hidden back fence
export const YARD_BACK_Y = GARDEN_BACK_Y - BACK_STRIP_DEPTH;
export const YARD_WIDTH = GARDEN_COLS * CELL_W;
export const YARD_DEPTH = GARDEN_FRONT_Y - YARD_BACK_Y;
export const YARD_SHEAR = YARD_DEPTH * DEPTH_DX_PER_DY; // how far the back edge is shifted right

/** Front-left x of player i's yard; the group of yards is centered on screen. */
export function yardLeft(playerCount: number, i: number): number {
  const extent = playerCount * YARD_WIDTH + YARD_SHEAR;
  return (GAME_WIDTH - extent) / 2 + i * YARD_WIDTH;
}

export const SCREEN = { w: GAME_WIDTH, h: GAME_HEIGHT };
