import { GAME_HEIGHT, GAME_WIDTH } from '../config';

// Vertical layout of the scene (1920x1080). Tweak freely.
export const HUD_HEIGHT = 80;
export const HORIZON_Y = 330; // base of the far hills
export const HOUSE_TOP_Y = 250; // roof peak
export const HOUSE_WALL_TOP_Y = 360;
export const GARDEN_TOP_Y = 540;
export const FENCE_Y = 850; // base of the fence
export const SIDEWALK_TOP_Y = 850;
export const ROAD_TOP_Y = 885;
export const ROAD_BOTTOM_Y = 1005;
export const BOTTOM_STRIP_Y = ROAD_BOTTOM_Y; // free strip, later used for touch controls

export const YARD_WIDTH = 640;

/** Left x of player i's yard (house + garden), yards are centered on screen. */
export function yardLeft(playerCount: number, i: number): number {
  return (GAME_WIDTH - playerCount * YARD_WIDTH) / 2 + i * YARD_WIDTH;
}

export const SCREEN = { w: GAME_WIDTH, h: GAME_HEIGHT };
