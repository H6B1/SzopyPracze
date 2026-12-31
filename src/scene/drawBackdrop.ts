import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { HORIZON_Y } from './layout';
import { BACKDROP, PAL, type Backdrop } from './palette';

type G = Phaser.GameObjects.Graphics;

/** Sky: flat mint with a slightly deeper band toward the horizon. */
export function drawSky(g: G, b: Backdrop = BACKDROP): void {
  g.fillStyle(b.sky, 1).fillRect(VIEW.left, VIEW.top, VIEW.right - VIEW.left, VIEW.bottom - VIEW.top);
  g.fillStyle(b.skyDeep, 0.5).fillRect(VIEW.left, HORIZON_Y - 120, VIEW.right - VIEW.left, 120);
}

interface HillLayer {
  base: number;
  amp1: number;
  amp2: number;
  f1: number;
  f2: number;
  p1: number;
  p2: number;
  fill: number;
  line: number;
  hatchRows: number;
  spacing: number;
}

function hill(g: G, h: HillLayer): void {
  const top = (x: number) => h.base + h.amp1 * Math.sin(x * h.f1 + h.p1) + h.amp2 * Math.sin(x * h.f2 + h.p2);
  const step = 8;
  const from = Math.floor(VIEW.left / step) * step;
  const to = VIEW.right + step;
  // fill
  g.fillStyle(h.fill, 1);
  g.beginPath();
  g.moveTo(from, VIEW.bottom);
  for (let x = from; x <= to; x += step) g.lineTo(x, top(x));
  g.lineTo(to, VIEW.bottom);
  g.closePath();
  g.fillPath();
  // contour-following hatch lines (like furrows), fading with depth
  for (let k = 1; k <= h.hatchRows; k++) {
    g.lineStyle(3, h.line, Math.max(0.25, 0.9 - k * 0.04));
    g.beginPath();
    for (let x = from; x <= to; x += step) {
      const y = top(x) + k * h.spacing;
      if (x === from) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokePath();
  }
  // dark ridge outline
  g.lineStyle(4, PAL.outline, 0.7);
  g.beginPath();
  for (let x = from; x <= to; x += step) {
    if (x === from) g.moveTo(x, top(x));
    else g.lineTo(x, top(x));
  }
  g.strokePath();
}

const HILLS_SINK_MAX = 85; // the nearest ridge still ends above the yards

export const HILL_LAYERS = 3;

/** Base of the hills: seen from close by, they stand lower, so there is still some sky above them. */
export const horizonY = (): number => HORIZON_Y + Math.min(HILLS_SINK_MAX, Math.max(0, VIEW.top) * 0.5);

/** The hills, far to near; `only` draws one of them (0 = the far one), for layers that move separately. */
export function drawHills(g: G, only?: number, b: Backdrop = BACKDROP): void {
  const y = horizonY();
  const draw = (index: number, h: HillLayer) => {
    if (only === undefined || only === index) hill(g, h);
  };
  draw(0, {
    base: y - 60, amp1: 38, amp2: 16, f1: 0.0035, f2: 0.011, p1: 0.6, p2: 2,
    fill: b.hillFar, line: b.hillFarLine, hatchRows: 8, spacing: 12,
  });
  draw(1, {
    base: y, amp1: 26, amp2: 12, f1: 0.005, f2: 0.014, p1: 3.1, p2: 0.4,
    fill: b.hillMid, line: b.hillMidLine, hatchRows: 14, spacing: 10,
  });
  draw(2, {
    base: y + 70, amp1: 16, amp2: 8, f1: 0.007, f2: 0.02, p1: 1.4, p2: 5,
    fill: b.hillNear, line: b.hillNearLine, hatchRows: 30, spacing: 9,
  });
}
