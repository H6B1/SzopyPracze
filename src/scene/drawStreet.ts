import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FENCE_Y, ROAD_BOTTOM_Y, ROAD_TOP_Y } from './layout';
import { PAL } from './palette';

type G = Phaser.GameObjects.Graphics;

export const LANE_Y = {
  far: ROAD_TOP_Y + 32,
  near: ROAD_BOTTOM_Y - 32,
};

export function drawStreet(g: G): void {
  // sidewalk with paving seams
  g.fillStyle(PAL.sidewalk, 1).fillRect(0, FENCE_Y, GAME_WIDTH, ROAD_TOP_Y - FENCE_Y);
  g.lineStyle(2, PAL.outline, 0.35);
  for (let x = 0; x < GAME_WIDTH; x += 90) {
    g.beginPath();
    g.moveTo(x, FENCE_Y);
    g.lineTo(x, ROAD_TOP_Y);
    g.strokePath();
  }
  // road with faint horizontal hatching
  g.fillStyle(PAL.road, 1).fillRect(0, ROAD_TOP_Y, GAME_WIDTH, ROAD_BOTTOM_Y - ROAD_TOP_Y);
  for (let y = ROAD_TOP_Y + 10; y < ROAD_BOTTOM_Y; y += 12) {
    g.lineStyle(2, 0x4d5961, 0.5);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(GAME_WIDTH, y);
    g.strokePath();
  }
  // center dashes
  const midY = (ROAD_TOP_Y + ROAD_BOTTOM_Y) / 2;
  g.fillStyle(PAL.roadLine, 1);
  for (let x = 20; x < GAME_WIDTH; x += 120) g.fillRect(x, midY - 4, 60, 8);
  g.lineStyle(4, PAL.outline, 1);
  g.beginPath();
  g.moveTo(0, ROAD_TOP_Y);
  g.lineTo(GAME_WIDTH, ROAD_TOP_Y);
  g.moveTo(0, ROAD_BOTTOM_Y);
  g.lineTo(GAME_WIDTH, ROAD_BOTTOM_Y);
  g.strokePath();
  // bottom strip (reserved for touch controls later)
  g.fillStyle(PAL.hillNear, 1).fillRect(0, ROAD_BOTTOM_Y, GAME_WIDTH, GAME_HEIGHT - ROAD_BOTTOM_Y);
}
