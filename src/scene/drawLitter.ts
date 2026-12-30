import Phaser from 'phaser';
import type { Rng } from '../core/rng';
import type { GardenGrid } from './gardenGrid';
import { YARD_DEPTH } from './layout';
import { PAL, shade } from './palette';
import { LOOK } from './season';

/** What the season leaves on the lawn of the columns c0..c1: blooms, fallen leaves or snow drifts. */
export function drawLitter(g: Phaser.GameObjects.Graphics, grid: GardenGrid, c0: number, c1: number, rng: Rng): void {
  const litter = LOOK.litter;
  if (!litter) return;
  const count = (litter.kind === 'drifts' ? 4 : litter.kind === 'leaves' ? 14 : 8) * (c1 - c0);
  for (let i = 0; i < count; i++) {
    const p = grid.pointAt(c0 + 0.15 + rng.next() * (c1 - c0 - 0.3), 10 + rng.next() * (YARD_DEPTH - 20));
    const color = litter.colors[Math.floor(rng.next() * litter.colors.length)];
    if (litter.kind === 'drifts') {
      const w = 30 + rng.next() * 44;
      g.fillStyle(PAL.grassDark, 0.18).fillEllipse(p.x + 4, p.y + 3, w, w * 0.3);
      g.fillStyle(color, 0.95).fillEllipse(p.x, p.y, w, w * 0.3);
    } else if (litter.kind === 'leaves') {
      const dx = rng.next() < 0.5 ? 8 : -8;
      g.fillStyle(color, 1).fillTriangle(p.x - dx, p.y, p.x, p.y - 5, p.x + dx, p.y - 1).fillTriangle(p.x - dx, p.y, p.x, p.y + 4, p.x + dx, p.y - 1);
      g.lineStyle(1.5, shade(color, 0.6), 1).lineBetween(p.x - dx, p.y, p.x + dx, p.y - 1);
    } else {
      g.fillStyle(color, 1).fillCircle(p.x, p.y, 4);
      g.fillStyle(PAL.mustard, 1).fillCircle(p.x, p.y, 1.6);
    }
  }
}
