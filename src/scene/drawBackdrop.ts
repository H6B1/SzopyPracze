import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { HORIZON_Y } from './layout';
import { PAL } from './palette';

type G = Phaser.GameObjects.Graphics;

function strokeLine(g: G, x1: number, y1: number, x2: number, y2: number, w: number, color: number, a = 1): void {
  g.lineStyle(w, color, a);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokePath();
}

/** Sky: flat mint with a slightly deeper band toward the horizon. */
export function drawSky(g: G): void {
  g.fillStyle(PAL.sky, 1).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  g.fillStyle(PAL.skyDeep, 0.5).fillRect(0, HORIZON_Y - 120, GAME_WIDTH, 120);
}

interface Blob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Cloud drawn as white horizontal stripes, like an engraving. */
function stripedCloud(g: G, blobs: Blob[], spacing = 8): void {
  const top = Math.min(...blobs.map((b) => b.cy - b.ry));
  const bottom = Math.max(...blobs.map((b) => b.cy + b.ry));
  for (let y = top; y <= bottom; y += spacing) {
    const spans: [number, number][] = [];
    for (const b of blobs) {
      const k = (y - b.cy) / b.ry;
      if (Math.abs(k) >= 1) continue;
      const half = b.rx * Math.sqrt(1 - k * k);
      spans.push([b.cx - half, b.cx + half]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let cur: [number, number] | null = null;
    const flush = () => cur && strokeLine(g, cur[0], y, cur[1], y, 4, PAL.cloud, 0.95);
    for (const s of spans) {
      if (cur && s[0] <= cur[1]) cur[1] = Math.max(cur[1], s[1]);
      else {
        flush();
        cur = [s[0], s[1]];
      }
    }
    flush();
  }
}

export function drawClouds(g: G): void {
  stripedCloud(g, [
    { cx: 280, cy: 150, rx: 150, ry: 38 },
    { cx: 380, cy: 130, rx: 110, ry: 42 },
    { cx: 200, cy: 135, rx: 90, ry: 30 },
  ]);
  stripedCloud(g, [
    { cx: 980, cy: 120, rx: 190, ry: 40 },
    { cx: 1080, cy: 100, rx: 120, ry: 44 },
    { cx: 880, cy: 110, rx: 100, ry: 32 },
  ]);
  stripedCloud(g, [
    { cx: 1620, cy: 190, rx: 170, ry: 36 },
    { cx: 1700, cy: 170, rx: 100, ry: 40 },
  ]);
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
  // fill
  g.fillStyle(h.fill, 1);
  g.beginPath();
  g.moveTo(0, GAME_HEIGHT);
  for (let x = 0; x <= GAME_WIDTH; x += step) g.lineTo(x, top(x));
  g.lineTo(GAME_WIDTH, GAME_HEIGHT);
  g.closePath();
  g.fillPath();
  // contour-following hatch lines (like furrows), fading with depth
  for (let k = 1; k <= h.hatchRows; k++) {
    g.lineStyle(3, h.line, Math.max(0.25, 0.9 - k * 0.04));
    g.beginPath();
    for (let x = 0; x <= GAME_WIDTH; x += step) {
      const y = top(x) + k * h.spacing;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokePath();
  }
  // dark ridge outline
  g.lineStyle(4, PAL.outline, 0.7);
  g.beginPath();
  for (let x = 0; x <= GAME_WIDTH; x += step) {
    if (x === 0) g.moveTo(x, top(x));
    else g.lineTo(x, top(x));
  }
  g.strokePath();
}

export function drawHills(g: G): void {
  hill(g, {
    base: HORIZON_Y - 60, amp1: 38, amp2: 16, f1: 0.0035, f2: 0.011, p1: 0.6, p2: 2,
    fill: PAL.hillFar, line: PAL.hillFarLine, hatchRows: 8, spacing: 12,
  });
  hill(g, {
    base: HORIZON_Y, amp1: 26, amp2: 12, f1: 0.005, f2: 0.014, p1: 3.1, p2: 0.4,
    fill: PAL.hillMid, line: PAL.hillMidLine, hatchRows: 14, spacing: 10,
  });
  hill(g, {
    base: HORIZON_Y + 70, amp1: 16, amp2: 8, f1: 0.007, f2: 0.02, p1: 1.4, p2: 5,
    fill: PAL.hillNear, line: PAL.hillNearLine, hatchRows: 30, spacing: 9,
  });
}
