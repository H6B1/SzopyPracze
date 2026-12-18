import { GAME_HEIGHT, GAME_WIDTH, GARDEN_ROWS } from '../config';

// Vertical layout of the scene (1920x1080). Tweak freely.
export const HUD_HEIGHT = 80;
export const HORIZON_Y = 330; // base of the far hills
export const FENCE_Y = 850; // top of the sidewalk, just in front of the front fence
export const SIDEWALK_TOP_Y = FENCE_Y;
export const ROAD_TOP_Y = 885;
export const ROAD_BOTTOM_Y = 1005;
export const BOTTOM_STRIP_Y = ROAD_BOTTOM_Y; // free strip, later used for touch controls

// ---- Oblique projection shared by house, garden and fence ----
// Depth goes up and to the right: moving 1 px "back" moves DEPTH_DX_PER_DY px right.
export const DEPTH_DX_PER_DY = 0.75;

// ---- Garden cells ----
export const CELL_W = 76;
export const CELL_H = 70;
export const GARDEN_FRONT_Y = FENCE_Y - 22; // front edge of the garden grid
export const GARDEN_BACK_Y = GARDEN_FRONT_Y - GARDEN_ROWS * CELL_H; // back edge, house stands here
export const GARDEN_FRONT_MARGIN = 26; // from the yard's left edge to the front-left garden corner

// ---- Yard (one per player: house + garden) ----
export const YARD_WIDTH = 640;

/** Left x of player i's yard, yards are centered on screen. */
export function yardLeft(playerCount: number, i: number): number {
  return (GAME_WIDTH - playerCount * YARD_WIDTH) / 2 + i * YARD_WIDTH;
}

export const SCREEN = { w: GAME_WIDTH, h: GAME_HEIGHT };
