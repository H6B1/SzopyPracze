import Phaser from 'phaser';
import { PAL, shade } from '../scene/palette';
import type { RaccoonSpec } from './raccoons';

type G = Phaser.GameObjects.Graphics;
type Pts = number[][];

const INK = PAL.outline;
const WHITE = 0xfffaf0;
const SILVER = 0xc3ccd6;
const LEATHER = 0x8a5a3c;
const GOLD = PAL.mustard as number;

/** Costumes that are more than a piece of clothing: drawn here, for the small raccoons and for the big ones on the posters. */
export type Costume = 'pirate' | 'spacesuit' | 'robe' | 'tutu' | 'hero' | 'bee' | 'armor' | 'chef' | 'cowboy' | 'dino';
export type CostumeHat = 'pirateHat' | 'bubble' | 'witchHat' | 'bun' | 'star' | 'antennae' | 'knight' | 'chefHat' | 'cowboyHat' | 'dinoHood';

/**
 * Draws in the units of the small raccoon (head at 40,40 with radius 24; body at 40,78 with radii 23 and 22),
 * put anywhere and at any size: x -> ox + x * sx, y -> oy + y * sy.
 */
export class Pen {
  constructor(
    private readonly g: G,
    private readonly ox: number,
    private readonly oy: number,
    private readonly sx: number,
    private readonly sy: number,
    private readonly lw: number,
  ) {}

  private points(pts: Pts): Phaser.Math.Vector2[] {
    return pts.map(([x, y]) => new Phaser.Math.Vector2(this.ox + x * this.sx, this.oy + y * this.sy));
  }

  poly(pts: Pts, fill: number, stroke = true): void {
    const v = this.points(pts);
    this.g.fillStyle(fill, 1).fillPoints(v, true);
    if (stroke) this.g.lineStyle(this.lw, INK, 1).strokePoints(v, true);
  }

  ellipse(x: number, y: number, w: number, h: number, fill: number, stroke = true, alpha = 1): void {
    const at = [this.ox + x * this.sx, this.oy + y * this.sy, w * this.sx, h * this.sy] as const;
    this.g.fillStyle(fill, alpha).fillEllipse(...at);
    if (stroke) this.g.lineStyle(this.lw, INK, 1).strokeEllipse(...at);
  }

  circle(x: number, y: number, r: number, fill: number, stroke = true, alpha = 1): void {
    this.ellipse(x, y, r * 2, r * 2, fill, stroke, alpha);
  }

  line(pts: Pts, width: number, color: number, alpha = 1): void {
    this.g.lineStyle(width * this.sx, color, alpha).strokePoints(this.points(pts), false);
  }

  star(x: number, y: number, r: number, fill: number, stroke = true): void {
    const pts: Pts = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const d = k % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    this.poly(pts, fill, stroke);
  }
}

/** Part of the body ellipse between two heights (for clothes that follow the body). */
export function bodyBand(y0: number, y1: number): Pts {
  const half = (y: number) => 23 * Math.sqrt(Math.max(0, 1 - ((y - 78) / 22) ** 2));
  const right: Pts = [];
  const left: Pts = [];
  for (let k = 0; k <= 8; k++) {
    const y = y0 + ((y1 - y0) * k) / 8;
    right.push([40 + half(y), y]);
    left.unshift([40 - half(y), y]);
  }
  return [...right, ...left];
}

/** Part of a circle around the head, from one angle to another (degrees, 270 = up). */
function headArc(r: number, from: number, to: number): Pts {
  const pts: Pts = [];
  for (let k = 0; k <= 16; k++) {
    const a = ((from + ((to - from) * k) / 16) * Math.PI) / 180;
    pts.push([40 + Math.cos(a) * r, 40 + Math.sin(a) * r]);
  }
  return pts;
}

/** Color of the mask around the eyes (superheroes have their own). */
export const maskColor = (spec: RaccoonSpec): number => (spec.hat === 'star' ? spec.hatColor : INK);

/** Whether the ears are under the hat. */
export const hidesEars = (spec: RaccoonSpec): boolean => spec.hat === 'knight' || spec.hat === 'dinoHood';

/** Color of the sleeves (null: bare arms). */
export function sleeveColor(spec: RaccoonSpec): number | null {
  switch (spec.outfit) {
    case 'pirate':
    case 'spacesuit':
    case 'chef':
      return WHITE;
    case 'bee':
      return INK;
    case 'armor':
      return SILVER;
    case 'apron':
      return null;
    default:
      return spec.outfitColor;
  }
}

/** Behind the whole raccoon: cape and wings. */
export function drawCostumeBack(p: Pen, spec: RaccoonSpec): void {
  if (spec.outfit === 'hero') p.poly([[24, 58], [56, 58], [78, 98], [62, 95], [40, 101], [20, 95], [2, 98]], spec.hatColor);
  if (spec.outfit === 'bee') {
    p.ellipse(15, 63, 25, 34, 0xd8f0ff);
    p.ellipse(70, 58, 26, 34, 0xd8f0ff);
  }
}

/** Clothes on the body (the sleeves are drawn with the arms). */
export function drawCostumeBody(p: Pen, spec: RaccoonSpec): void {
  const oc = spec.outfitColor;
  const outline = (y0: number, y1: number) => p.line([...bodyBand(y0, y1), bodyBand(y0, y1)[0]], 3, INK);
  const belt = (y: number, color: number) => {
    p.poly(bodyBand(y, y + 6), color);
    p.poly([[36, y - 1], [44, y - 1], [44, y + 7], [36, y + 7]], GOLD);
  };
  switch (spec.outfit) {
    case 'pirate':
      p.poly(bodyBand(59, 94), WHITE);
      for (const y of [64, 71, 78]) p.poly(bodyBand(y, y + 3), PAL.coral, false);
      p.poly([[21, 64], [32, 60], [31, 88], [21, 88]], oc);
      p.poly([[59, 64], [48, 60], [49, 88], [59, 88]], oc);
      belt(84, INK);
      break;
    case 'spacesuit':
      p.poly(bodyBand(59, 99), WHITE);
      p.poly([[29, 72], [51, 72], [51, 87], [29, 87]], SILVER);
      p.circle(35, 77, 2.6, PAL.coral, false);
      p.circle(42, 77, 2.6, GOLD, false);
      p.poly([[33, 82], [47, 82], [47, 84.5], [33, 84.5]], oc, false);
      p.poly(bodyBand(91, 95), oc);
      break;
    case 'robe':
      p.poly([[24, 60], [56, 60], [66, 84], [72, 101], [8, 101], [14, 84]], oc);
      p.star(24, 90, 4.5, GOLD, false);
      p.star(56, 88, 4.5, GOLD, false);
      p.star(41, 95, 3.5, GOLD, false);
      p.poly([[19, 74], [61, 74], [62.5, 79], [17.5, 79]], shade(oc, 0.6));
      break;
    case 'tutu':
      p.poly(bodyBand(60, 84), oc);
      p.ellipse(40, 89, 76, 18, shade(oc, 1.25));
      p.ellipse(40, 85, 62, 13, WHITE);
      p.ellipse(40, 81, 47, 8, oc);
      p.circle(40, 67, 2.5, WHITE, false);
      break;
    case 'hero':
      p.poly(bodyBand(59, 96), oc);
      p.star(40, 73, 9, GOLD);
      belt(84, GOLD);
      break;
    case 'bee':
      p.poly(bodyBand(59, 99), oc);
      p.poly(bodyBand(67, 73), INK, false);
      p.poly(bodyBand(80, 86), INK, false);
      p.poly(bodyBand(93, 98), INK, false);
      break;
    case 'armor':
      p.poly(bodyBand(59, 97), SILVER);
      p.poly([[29, 61], [51, 61], [51, 96], [40, 101], [29, 96]], oc);
      p.poly([[37.5, 68], [42.5, 68], [42.5, 75], [49, 75], [49, 80], [42.5, 80], [42.5, 90], [37.5, 90], [37.5, 80], [31, 80], [31, 75], [37.5, 75]], WHITE, false);
      break;
    case 'chef':
      p.poly(bodyBand(59, 95), WHITE);
      p.line([[33, 66], [33, 94]], 2, INK, 0.5);
      for (const y of [74, 82, 90]) {
        p.circle(37, y, 1.8, INK, false);
        p.circle(46, y, 1.8, INK, false);
      }
      p.poly([[25, 61], [55, 61], [47, 67], [40, 74], [33, 67]], oc);
      break;
    case 'cowboy':
      p.poly(bodyBand(59, 92), oc);
      for (const x of [32, 40, 48]) p.line([[x, 62], [x, 86]], 1.6, WHITE, 0.7);
      for (const y of [68, 76]) p.line([[26, y], [54, y]], 1.6, WHITE, 0.7);
      p.poly([[20, 66], [30, 60], [30, 89], [22, 89]], LEATHER);
      p.poly([[60, 66], [50, 60], [50, 89], [58, 89]], LEATHER);
      p.star(54, 73, 5, GOLD);
      p.poly([[24, 60], [56, 60], [40, 74]], PAL.coral);
      belt(87, shade(LEATHER, 0.7));
      break;
    case 'dino':
      p.poly(bodyBand(59, 100), oc);
      p.ellipse(40, 83, 27, 28, shade(oc, 1.35), false);
      for (const y of [76, 83, 90]) p.line([[30, y], [50, y]], 1.8, oc);
      break;
    default:
      return;
  }
  if (spec.outfit === 'bee') outline(59, 99);
}

/** Behind the head: hoods. */
export function drawHeadBack(p: Pen, spec: RaccoonSpec): void {
  if (spec.hat === 'dinoHood') p.circle(40, 40, 30, spec.hatColor);
  if (spec.hat === 'bun') p.circle(40, 9, 12, LEATHER);
}

/** Over the finished face: lashes, the costume's hat and what goes on the face. */
export function drawHeadFront(p: Pen, spec: RaccoonSpec): void {
  const hc = spec.hatColor;
  if (spec.girl) {
    for (const s of [-1, 1]) {
      p.line([[40 + s * 18, 33], [40 + s * 24.5, 29.5]], 2.4, INK);
      p.line([[40 + s * 15, 31.5], [40 + s * 19.5, 25.5]], 2.4, INK);
    }
  }
  switch (spec.accessory) {
    case 'eyepatch':
      p.line([[20, 24], [49, 37], [62, 46]], 2.5, GOLD);
      p.circle(49, 37, 7.5, 0xa33b32);
      break;
    case 'mustache':
      p.poly([[40, 51], [33, 49], [24, 53], [19, 49], [23, 58], [33, 58], [40, 54], [47, 58], [57, 58], [61, 49], [56, 53], [47, 49]], 0x5b3a26);
      break;
    default:
      break;
  }
  switch (spec.hat) {
    case 'pirateHat':
      p.poly([[8, 23], [10, 7], [24, 9], [40, -7], [56, 9], [70, 7], [72, 23], [56, 18], [40, 16.5], [24, 18]], hc);
      p.line([[11, 20], [24, 15], [40, 13.5], [56, 15], [69, 20]], 2.5, GOLD);
      p.circle(40, 4, 5, WHITE, false);
      p.poly([[37, 7], [43, 7], [43, 11], [37, 11]], WHITE, false);
      p.circle(38, 4, 1.3, INK, false);
      p.circle(42, 4, 1.3, INK, false);
      break;
    case 'bubble':
      p.line([[62, 12], [69, -2]], 2.5, INK);
      p.circle(70, -4, 4, PAL.coral);
      p.circle(40, 34, 33, 0xcdeeff, true, 0.14);
      p.line(headArc(29, 198, 238).map(([x, y]) => [x, y - 6]), 4, 0xffffff, 0.9);
      p.poly([[21, 60], [59, 60], [57, 67], [23, 67]], hc);
      break;
    case 'witchHat':
      p.poly([[21, 20], [31, -4], [41, -18], [57, -20], [51, -9], [59, 20]], hc);
      p.ellipse(40, 20, 76, 13, hc);
      p.poly([[24.5, 11], [56, 11], [58, 18], [22, 18]], GOLD);
      p.star(49, -1, 4, GOLD, false);
      break;
    case 'bun':
      p.poly([[40, 18], [28, 11], [28, 24]], hc);
      p.poly([[40, 18], [52, 11], [52, 24]], hc);
      p.circle(40, 18, 3.5, shade(hc, 0.75));
      break;
    case 'star':
      p.line(headArc(24, 205, 335), 5, hc);
      p.star(40, 16, 9, GOLD);
      break;
    case 'antennae':
      for (const s of [-1, 1]) {
        p.line([[40 + s * 7, 17], [40 + s * 9, 5], [40 + s * 16, -6]], 3, INK);
        p.circle(40 + s * 17, -8, 5, hc);
      }
      p.line(headArc(24, 215, 325), 6, INK);
      break;
    case 'knight':
      p.poly([[37, 14], [33, -4], [42, -16], [60, -14], [70, -2], [58, -4], [47, 1], [43, 14]], hc); // plume
      p.poly(headArc(28, 200, 340), SILVER);
      p.poly([[14, 21], [66, 21], [68, 29], [12, 29]], shade(SILVER, 0.8));
      p.line([[40, 12], [40, 21]], 2.5, INK, 0.5);
      for (const x of [18, 29, 51, 62]) p.circle(x, 25, 1.6, INK, false);
      break;
    case 'chefHat':
      p.circle(24, 2, 11, WHITE);
      p.circle(56, 2, 11, WHITE);
      p.circle(40, -5, 14, WHITE);
      p.poly([[21, 8], [59, 8], [58, 23], [22, 23]], WHITE);
      break;
    case 'cowboyHat':
      p.poly([[22, 19], [25, 0], [33, -6], [40, -1], [47, -6], [55, 0], [58, 19]], hc);
      p.poly([[2, 12], [14, 20], [40, 23], [66, 20], [78, 12], [70, 25], [40, 29], [10, 25]], hc);
      p.poly([[23, 13], [57, 13], [58, 19], [40, 22], [22, 19]], PAL.coral);
      break;
    case 'dinoHood':
      for (const a of [215, 242, 270, 298, 325]) {
        const at = (deg: number, r: number) => [40 + Math.cos((deg * Math.PI) / 180) * r, 40 + Math.sin((deg * Math.PI) / 180) * r];
        p.poly([at(a - 11, 28), at(a, 43), at(a + 11, 28)], GOLD);
      }
      p.poly([...headArc(30, 192, 348), ...headArc(18, 325, 215)], hc);
      for (const x of [27, 53]) {
        p.circle(x, 18, 5, WHITE);
        p.circle(x + 0.8, 18.5, 2.2, INK, false);
      }
      for (const x of [30, 36.5, 43.5, 50]) p.poly([[x - 3, 26], [x + 3, 26], [x, 31]], WHITE, false);
      break;
    default:
      break;
  }
}
