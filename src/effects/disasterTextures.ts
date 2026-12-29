import type Phaser from 'phaser';
import { drawRaccoon, RACCOON_H, RACCOON_W, type RaccoonSpec } from '../game/raccoons';
import { bake, fillOutlined } from '../game/textures';
import { PAL } from '../scene/palette';

type G = Phaser.GameObjects.Graphics;

export const DISASTER_TEX = {
  eagle: 'disaster-eagle',
  locust: 'disaster-locust',
  puff: 'disaster-puff',
  whirl: 'disaster-whirl',
  streak: 'disaster-streak',
  duck: 'disaster-duck',
  neighbour: 'disaster-neighbour',
} as const;

const INK = PAL.outline;
const NEIGHBOUR_SCALE = 1.2;
const NEIGHBOUR: RaccoonSpec = { fur: 0x857a70, outfit: 'striped', outfitColor: 0x6d7f9c, hat: 'crown', hatColor: PAL.mustard, accessory: 'none' };

function drawEagle(g: G): void {
  // flying to the right, wings spread
  fillOutlined(g, [[100, 62], [40, 4], [16, 10], [30, 26], [14, 32], [44, 50], [40, 60], [86, 80]], 0x5b4030);
  fillOutlined(g, [[118, 62], [150, 2], [178, 4], [168, 22], [188, 26], [160, 48], [136, 74]], 0x6b4b38);
  fillOutlined(g, [[52, 84], [16, 74], [10, 92], [26, 102], [58, 94]], 0xf6f2e8); // tail
  g.fillStyle(0x5b4030, 1).fillEllipse(106, 80, 112, 38);
  g.lineStyle(3, INK, 1).strokeEllipse(106, 80, 112, 38);
  g.fillStyle(0xf6f2e8, 1).fillCircle(162, 70, 19);
  g.lineStyle(3, INK, 1).strokeCircle(162, 70, 19);
  fillOutlined(g, [[176, 62], [202, 70], [196, 82], [176, 78]], PAL.mustard, 2); // beak
  g.fillStyle(INK, 1).fillCircle(168, 66, 4);
  g.lineStyle(4, INK, 1).lineBetween(158, 55, 175, 61); // an angry brow
}

function drawLocust(g: G): void {
  g.lineStyle(2, INK, 1).lineBetween(10, 14, 5, 21).lineBetween(16, 14, 14, 21);
  g.fillStyle(0xd8e8b0, 0.8).fillEllipse(11, 6, 17, 7);
  g.fillStyle(0x7f9a35, 1).fillEllipse(15, 12, 24, 8);
  g.fillStyle(INK, 1).fillCircle(24, 11, 2.5);
}

function drawDuck(g: G): void {
  g.fillStyle(0xffd84a, 1).fillEllipse(34, 44, 58, 32).fillCircle(52, 22, 16);
  g.lineStyle(3, INK, 1).strokeEllipse(34, 44, 58, 32).strokeCircle(52, 22, 16);
  g.fillStyle(0xffd84a, 1).fillEllipse(44, 36, 24, 12);
  fillOutlined(g, [[66, 20], [80, 25], [66, 30]], PAL.coral, 2);
  g.fillStyle(INK, 1).fillCircle(56, 18, 3);
}

function drawNeighbour(g: G): void {
  drawRaccoon(g, NEIGHBOUR, NEIGHBOUR_SCALE);
  const at = (v: number) => v * NEIGHBOUR_SCALE;
  g.fillStyle(0xe2674a, 1).fillCircle(at(40), at(63), at(6)); // the red nose
  g.lineStyle(2.5, INK, 1).strokeCircle(at(40), at(63), at(6));
  fillOutlined(g, [[at(66), at(66)], [at(66), at(74)], [at(62), at(80)], [at(62), at(100)], [at(76), at(100)], [at(76), at(80)], [at(72), at(74)], [at(72), at(66)]], 0x4f8a55); // the bottle
  g.fillStyle(0xfbf3dc, 1).fillRect(at(63), at(85), at(12), at(8));
}

export function createDisasterTextures(scene: Phaser.Scene): void {
  bake(scene, DISASTER_TEX.eagle, 206, 108, drawEagle);
  bake(scene, DISASTER_TEX.locust, 30, 24, drawLocust);
  bake(scene, DISASTER_TEX.puff, 64, 64, (g) => {
    g.fillStyle(0xffffff, 0.35).fillCircle(32, 32, 31);
    g.fillStyle(0xffffff, 0.6).fillCircle(32, 32, 23);
  });
  bake(scene, DISASTER_TEX.whirl, 200, 60, (g) => {
    g.fillStyle(0xffffff, 0.75).fillEllipse(100, 30, 196, 54);
    g.lineStyle(5, INK, 0.45).strokeEllipse(100, 30, 192, 50);
    g.lineStyle(4, INK, 0.3).beginPath().arc(100, 6, 70, 0.4, 2.4).strokePath();
  });
  bake(scene, DISASTER_TEX.streak, 260, 8, (g) => g.fillStyle(0xffffff, 1).fillEllipse(130, 4, 258, 6));
  bake(scene, DISASTER_TEX.duck, 84, 64, drawDuck);
  bake(scene, DISASTER_TEX.neighbour, RACCOON_W * NEIGHBOUR_SCALE, RACCOON_H * NEIGHBOUR_SCALE, drawNeighbour);
}
