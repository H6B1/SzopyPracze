import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { DEPTH_DX_PER_DY, FENCE_Y, ROAD_BOTTOM_Y, ROAD_TOP_Y } from './layout';
import { PAL, shade } from './palette';
import { line, poly } from './shapes';

type G = Phaser.GameObjects.Graphics;

const LANE_MARGIN = 34; // distance of the car lane centers from the road edges
export const LANE_Y = {
  far: ROAD_TOP_Y + LANE_MARGIN,
  near: ROAD_BOTTOM_Y - LANE_MARGIN,
};

const CURB_H = 10;

/** Flat ground quad in the oblique projection: a rectangle of width w and depth d (going back/up-right). */
function groundQuad(g: G, x: number, frontY: number, w: number, d: number, fill: number, alpha = 1): void {
  const sh = d * DEPTH_DX_PER_DY;
  poly(g, [[x, frontY], [x + w, frontY], [x + w + sh, frontY - d], [x + sh, frontY - d]], fill, null, 0, alpha);
}

export function drawStreet(g: G): void {
  const { left, right } = VIEW;
  const width = right - left;
  /** First x at or left of the screen edge of a pattern repeating every `period` px (so it doesn't shift with the screen size). */
  const firstX = (offset: number, period: number) => offset + Math.floor((left - offset) / period) * period;
  const sidewalkDepth = ROAD_TOP_Y - CURB_H - FENCE_Y;
  // sidewalk with paving seams running along the depth direction
  g.fillStyle(PAL.sidewalk, 1).fillRect(left, FENCE_Y, width, ROAD_TOP_Y - FENCE_Y);
  const sh = sidewalkDepth * DEPTH_DX_PER_DY;
  for (let x = firstX(-sh, 110); x < right; x += 110) {
    line(g, x, FENCE_Y + sidewalkDepth, x + sh, FENCE_Y, 2, PAL.outline, 0.3);
  }
  line(g, left, FENCE_Y + sidewalkDepth / 2, right, FENCE_Y + sidewalkDepth / 2, 2, PAL.outline, 0.18);
  // curb: lit top edge and a darker vertical face toward the road
  g.fillStyle(shade(PAL.sidewalk, 1.1), 1).fillRect(left, ROAD_TOP_Y - CURB_H, width, 4);
  g.fillStyle(shade(PAL.sidewalk, 0.72), 1).fillRect(left, ROAD_TOP_Y - CURB_H + 4, width, CURB_H - 4);

  // road with faint horizontal hatching
  g.fillStyle(PAL.road, 1).fillRect(left, ROAD_TOP_Y, width, ROAD_BOTTOM_Y - ROAD_TOP_Y);
  for (let y = ROAD_TOP_Y + 10; y < ROAD_BOTTOM_Y; y += 12) {
    line(g, left, y, right, y, 2, 0x4d5961, 0.5);
  }
  // center dashes lying flat on the road (parallelograms in the same projection)
  const midY = (ROAD_TOP_Y + ROAD_BOTTOM_Y) / 2;
  const dashDepth = 16;
  for (let x = firstX(10, 130); x < right; x += 130) groundQuad(g, x, midY + dashDepth / 2, 70, dashDepth, PAL.roadLine);
  // edge lines along both sides of the road
  groundQuad(g, left - 10, ROAD_TOP_Y + 14, width + 10, 5, PAL.roadLine, 0.55);
  groundQuad(g, left - 10, ROAD_BOTTOM_Y - 4, width + 10, 5, PAL.roadLine, 0.55);
  line(g, left, ROAD_TOP_Y, right, ROAD_TOP_Y, 4, PAL.outline);
  line(g, left, ROAD_BOTTOM_Y, right, ROAD_BOTTOM_Y, 4, PAL.outline);

  // bottom strip (reserved for the touch controls later)
  g.fillStyle(PAL.hillNear, 1).fillRect(left, ROAD_BOTTOM_Y, width, Math.max(1, VIEW.bottom - ROAD_BOTTOM_Y));
}
