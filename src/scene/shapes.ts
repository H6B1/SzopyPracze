import Phaser from 'phaser';
import { PAL } from './palette';

type G = Phaser.GameObjects.Graphics;
export type Pt = [number, number];

/** Filled polygon with optional outline. */
export function poly(g: G, pts: Pt[], fill: number, outline: number | null = PAL.outline, lw = 3, alpha = 1): void {
  g.fillStyle(fill, alpha);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
  if (outline !== null) {
    g.lineStyle(lw, outline, 1);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.strokePath();
  }
}

export function line(g: G, x1: number, y1: number, x2: number, y2: number, w: number, color: number, a = 1): void {
  g.lineStyle(w, color, a);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokePath();
}

export function box(g: G, x: number, y: number, w: number, h: number, fill: number, outline: number | null = PAL.outline, lw = 3): void {
  g.fillStyle(fill, 1).fillRect(x, y, w, h);
  if (outline !== null) g.lineStyle(lw, outline, 1).strokeRect(x, y, w, h);
}
