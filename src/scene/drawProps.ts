import Phaser from 'phaser';
import { FENCE_Y } from './layout';
import { PAL, shade } from './palette';
import { box, line, poly } from './shapes';

type G = Phaser.GameObjects.Graphics;

/** Round bush: soft ground shadow, dark base, lit top-left highlight. */
export function drawBush(g: G, x: number, y: number, r: number): void {
  g.fillStyle(PAL.outline, 0.3).fillEllipse(x + r * 0.5, y + 4, r * 2.6, r * 0.7);
  const dark = shade(PAL.grassDark, 1.1);
  const mid = shade(PAL.hillNearLine, 1.15);
  const light = shade(PAL.hillMid, 1.0);
  for (const [dx, dy, rr] of [[-r * 0.6, -r * 0.3, r * 0.75], [r * 0.6, -r * 0.3, r * 0.75], [0, -r * 0.7, r * 0.85]] as const) {
    g.fillStyle(dark, 1).fillCircle(x + dx, y + dy, rr);
    g.lineStyle(3, PAL.outline, 1).strokeCircle(x + dx, y + dy, rr);
  }
  for (const [dx, dy, rr] of [[-r * 0.6, -r * 0.35, r * 0.6], [r * 0.6, -r * 0.35, r * 0.6], [0, -r * 0.8, r * 0.7]] as const) {
    g.fillStyle(mid, 1).fillCircle(x + dx - 3, y + dy - 3, rr);
  }
  g.fillStyle(light, 1).fillCircle(x - r * 0.35, y - r * 0.95, r * 0.32);
  g.fillStyle(0xffffff, 0.25).fillCircle(x - r * 0.45, y - r * 1.05, r * 0.14);
}

/** Cylindrical wooden pole with left highlight, right shade and a ground shadow. */
export function drawPole(g: G, x: number, topY: number, bottomY: number): void {
  g.fillStyle(PAL.outline, 0.3).fillEllipse(x + 26, bottomY, 70, 16);
  const w = 16;
  box(g, x - w / 2, topY, w, bottomY - topY, PAL.wood, PAL.outline, 3);
  g.fillStyle(shade(PAL.wood, 1.3), 1).fillRect(x - w / 2 + 2, topY + 2, 4, bottomY - topY - 4);
  g.fillStyle(shade(PAL.wood, 0.65), 1).fillRect(x + 2, topY + 2, w / 2 - 4, bottomY - topY - 4);
  box(g, x - 11, topY - 8, 22, 10, shade(PAL.wood, 0.8), PAL.outline, 3); // cap
  box(g, x - 13, bottomY - 8, 26, 10, shade(PAL.sidewalk, 0.9), PAL.outline, 3); // concrete foot
}

/** A clothespin: two prongs, a darker one in shadow. */
export function drawPeg(g: G, x: number, y: number): void {
  g.fillStyle(PAL.outline, 0.25).fillEllipse(x + 8, y + 24, 22, 6);
  box(g, x - 6, y - 4, 7, 24, PAL.coral, PAL.outline, 2);
  box(g, x + 1, y - 4, 7, 24, shade(PAL.coral, 0.72), PAL.outline, 2);
}

/** Picket fence with lit left edge, shaded right edge and a shadow on the sidewalk. */
export function drawFence(g: G, left: number, width: number): void {
  g.fillStyle(PAL.outline, 0.22).fillRect(left + 12, FENCE_Y, width - 24, 12);
  for (const ry of [FENCE_Y - 34, FENCE_Y - 14]) {
    box(g, left + 4, ry - 4, width - 28, 8, shade(PAL.wood, 0.85), PAL.outline, 3);
    line(g, left + 6, ry - 2, left + width - 26, ry - 2, 2, shade(PAL.wood, 1.3), 0.8);
  }
  for (let x = left + 10; x < left + width - 20; x += 34) {
    box(g, x, FENCE_Y - 52, 22, 52, PAL.wood, PAL.outline, 3);
    g.fillStyle(shade(PAL.wood, 1.25), 1).fillRect(x + 2, FENCE_Y - 50, 5, 48);
    g.fillStyle(shade(PAL.wood, 0.7), 1).fillRect(x + 16, FENCE_Y - 50, 4, 48);
    poly(g, [[x, FENCE_Y - 52], [x + 22, FENCE_Y - 52], [x + 11, FENCE_Y - 64]], PAL.wood, PAL.outline, 3);
    poly(g, [[x + 11, FENCE_Y - 52], [x + 22, FENCE_Y - 52], [x + 11, FENCE_Y - 64]], shade(PAL.wood, 0.75), null);
    g.fillStyle(PAL.outline, 0.18).fillRect(x + 3, FENCE_Y - 34 + 4, 16, 6); // shadow of the rail on the picket
  }
}
