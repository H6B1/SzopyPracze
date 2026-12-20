import Phaser from 'phaser';
import type { ClothesType } from '../config';
import { PAL, shade } from '../scene/palette';

type G = Phaser.GameObjects.Graphics;
type P = [number, number];

const INK = PAL.outline;
const DROP = 0x7ec3ef;
const MUD = 0x6b4a2a;

/** How to place a drawing: designed in a 100 x 100 box, mapped to (x, y) at a size and angle. */
export interface ClothesPlacement {
  x: number; // where the box center goes
  y: number;
  sx: number; // box units to px
  sy: number;
  angle?: number;
  line?: number; // outline width in px
}

export interface ClothesLook {
  color: number;
  wet?: boolean; // darker, with drops along the bottom
  dirty?: boolean; // mud blots
}

/** Pen that maps box coordinates to the screen; outlines keep their width at any size. */
class Pen {
  private readonly cos: number;
  private readonly sin: number;
  readonly lw: number;

  constructor(private readonly g: G, private readonly at: ClothesPlacement) {
    this.cos = Math.cos(at.angle ?? 0);
    this.sin = Math.sin(at.angle ?? 0);
    this.lw = at.line ?? 5;
  }

  p([x, y]: P): Phaser.Math.Vector2 {
    const dx = (x - 50) * this.at.sx;
    const dy = (y - 50) * this.at.sy;
    return new Phaser.Math.Vector2(this.at.x + dx * this.cos - dy * this.sin, this.at.y + dx * this.sin + dy * this.cos);
  }

  fill(pts: P[], color: number, alpha = 1): this {
    this.g.fillStyle(color, alpha).fillPoints(pts.map((q) => this.p(q)), true);
    return this;
  }

  shape(pts: P[], color: number): this {
    this.fill(pts, color);
    this.g.lineStyle(this.lw, INK, 1).strokePoints(pts.map((q) => this.p(q)), true);
    return this;
  }

  line(pts: P[], color: number = INK, width = this.lw, alpha = 1): this {
    this.g.lineStyle(width, color, alpha).strokePoints(pts.map((q) => this.p(q)), false, false);
    return this;
  }

  /** Ellipse as a polygon (so it follows the rotation and the box scale). */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: number, outline = false): this {
    const pts: P[] = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    });
    return outline ? this.shape(pts, color) : this.fill(pts, color);
  }
}

/** Smooth curve through points (quadratic midpoints), as a list of points. */
function smooth(pts: P[], closed = true, steps = 4): P[] {
  const out: P[] = [];
  const n = pts.length;
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const c = pts[(i + 2) % n];
    const m1: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m2: P = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    if (!closed && i === count - 1) {
      out.push(m1, b);
      break;
    }
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      out.push([u * u * m1[0] + 2 * u * t * b[0] + t * t * m2[0], u * u * m1[1] + 2 * u * t * b[1] + t * t * m2[1]]);
    }
  }
  return out;
}

function drops(pen: Pen, xs: number[], y: number): void {
  for (const x of xs) {
    pen.shape([[x, y - 5], [x + 3.5, y + 2], [x, y + 5], [x - 3.5, y + 2]], DROP);
  }
}

function mud(pen: Pen, spots: [number, number, number][]): void {
  for (const [x, y, r] of spots) pen.ellipse(x, y, r, r * 0.8, MUD);
}

function shirt(pen: Pen, look: ClothesLook): void {
  const c = look.color;
  const body = smooth([
    [36, 3], [50, 13], [64, 3], [82, 9], [99, 26], [89, 42], [78, 35], [79, 70], [80, 95], [50, 99], [20, 95], [21, 70], [22, 35], [11, 42], [1, 26], [18, 9],
  ]);
  pen.shape(body, c);
  pen.fill([[64, 38], [78, 36], [79, 70], [80, 94], [66, 96]], shade(c, 0.82)); // shaded side
  pen.fill([[22, 50], [78, 50], [78, 60], [22, 60]], 0xffffff, 0.75); // chest stripe
  pen.line([[22, 50], [78, 50]], INK, pen.lw * 0.5, 0.5).line([[22, 60], [78, 60]], INK, pen.lw * 0.5, 0.5);
  pen.shape([[29, 66], [42, 66], [42, 79], [35.5, 82], [29, 79]], shade(c, 0.88)); // pocket
  pen.line(smooth([[36, 3], [50, 15], [64, 3]], false), shade(c, 0.6), pen.lw * 1.8); // collar
  pen.line([[5, 33], [14, 40]], shade(c, 0.6), pen.lw * 1.2).line([[95, 33], [86, 40]], shade(c, 0.6), pen.lw * 1.2); // cuffs
  pen.line(smooth([[56, 72], [60, 82], [58, 92]], false), shade(c, 0.7), pen.lw * 0.6); // folds
  pen.line(smooth([[30, 86], [36, 90], [44, 89]], false), shade(c, 0.7), pen.lw * 0.6);
  pen.line(body, INK);
  if (look.dirty) mud(pen, [[34, 40, 7], [66, 74, 8], [48, 88, 4]]);
  if (look.wet) drops(pen, [30, 50, 70], 99);
}

function socks(pen: Pen, look: ClothesLook): void {
  const sock = (ox: number, oy: number, c: number) => {
    const outline = smooth([
      [ox, oy], [ox + 24, oy], [ox + 24, oy + 46], [ox + 34, oy + 52], [ox + 44, oy + 58], [ox + 42, oy + 70], [ox + 26, oy + 72], [ox + 6, oy + 70], [ox - 2, oy + 60], [ox, oy + 40],
    ]);
    pen.shape(outline, c);
    pen.fill([[ox + 2, oy + 1], [ox + 22, oy + 1], [ox + 22, oy + 11], [ox + 2, oy + 11]], 0xffffff, 0.85); // cuff
    for (const x of [6, 11, 16]) pen.line([[ox + x, oy + 2], [ox + x, oy + 10]], INK, pen.lw * 0.4, 0.5);
    pen.fill([[ox, oy + 20], [ox + 24, oy + 20], [ox + 24, oy + 26], [ox, oy + 26]], shade(c, 0.7)); // stripes
    pen.fill([[ox, oy + 31], [ox + 24, oy + 31], [ox + 24, oy + 37], [ox, oy + 37]], shade(c, 0.7));
    pen.fill(smooth([[ox - 1, oy + 56], [ox + 8, oy + 58], [ox + 10, oy + 71], [ox + 2, oy + 68]]), 0xffffff, 0.85); // heel
    pen.fill(smooth([[ox + 36, oy + 55], [ox + 44, oy + 58], [ox + 42, oy + 70], [ox + 34, oy + 71]]), 0xffffff, 0.85); // toes
    pen.line(outline, INK);
  };
  sock(10, 4, shade(look.color, 0.88));
  sock(40, 20, look.color);
  if (look.dirty) mud(pen, [[20, 50, 6], [62, 62, 7], [74, 84, 4]]);
  if (look.wet) drops(pen, [24, 58, 76], 96);
}

function pants(pen: Pen, look: ClothesLook): void {
  const c = look.color;
  const outline: P[] = [[12, 2], [88, 2], [90, 40], [93, 96], [60, 98], [51, 38], [49, 38], [40, 98], [7, 96], [10, 40]];
  pen.shape(outline, c);
  pen.fill([[62, 14], [88, 14], [91, 60], [93, 96], [72, 97]], shade(c, 0.82)); // shaded leg
  pen.fill([[12, 2], [88, 2], [88, 13], [12, 13]], shade(c, 0.75)); // waistband
  for (const x of [22, 40, 60, 78]) pen.fill([[x - 2, 0], [x + 2, 0], [x + 2, 15], [x - 2, 15]], shade(c, 0.6)); // belt loops
  pen.ellipse(50, 8, 3.2, 3.2, PAL.mustard, true); // button
  pen.line([[50, 14], [50, 34]], INK, pen.lw * 0.6, 0.6); // fly
  pen.line(smooth([[13, 16], [26, 18], [31, 30]], false), INK, pen.lw * 0.6, 0.7); // pockets
  pen.line(smooth([[87, 16], [74, 18], [69, 30]], false), INK, pen.lw * 0.6, 0.7);
  pen.line([[27, 24], [24, 90]], shade(c, 0.65), pen.lw * 0.6).line([[73, 24], [76, 90]], shade(c, 0.6), pen.lw * 0.6); // creases
  pen.fill([[7.6, 86], [40.8, 87], [40, 98], [7, 96]], shade(c, 1.15)); // turned-up hems
  pen.fill([[59.4, 87], [92.5, 86], [93, 96], [60, 98]], shade(c, 1.05));
  pen.line([[7.6, 86], [40.8, 87]], INK, pen.lw * 0.6).line([[59.4, 87], [92.5, 86]], INK, pen.lw * 0.6);
  pen.line([...outline, outline[0]], INK);
  if (look.dirty) mud(pen, [[24, 70, 7], [74, 52, 6], [30, 30, 5]]);
  if (look.wet) drops(pen, [22, 76], 100);
}

const DRAW: Record<ClothesType, (pen: Pen, look: ClothesLook) => void> = { shirt, socks, pants };

/** Draws a piece of clothing (illustration style) into a Graphics. */
export function drawClothesArt(g: G, type: ClothesType, at: ClothesPlacement, look: ClothesLook): void {
  DRAW[type](new Pen(g, at), look);
}
