import Phaser from 'phaser';
import { RACCOON_COLORS } from '../config';
import { PAL, shade } from '../scene/palette';
import { bodyBand, drawCostumeBack, drawCostumeBody, drawHeadBack, drawHeadFront, hidesEars, maskColor, Pen, sleeveColor, type Costume, type CostumeHat } from './costumes';

type G = Phaser.GameObjects.Graphics;

export type Outfit = 'tshirt' | 'striped' | 'hoodie' | 'dress' | 'overalls' | 'apron' | 'jacket' | Costume;
export type Hat = 'none' | 'cap' | 'beanie' | 'bow' | 'flower' | 'straw' | 'crown' | 'headband' | CostumeHat;
export type Accessory = 'none' | 'glasses' | 'scarf' | 'bowtie' | 'freckles' | 'eyepatch' | 'mustache';

/** One raccoon put together from parts. */
export interface RaccoonSpec {
  fur: number;
  outfit: Outfit;
  outfitColor: number;
  hat: Hat;
  hatColor: number;
  accessory: Accessory;
  /** Drawn with eyelashes. */
  girl?: boolean;
}

const C = RACCOON_COLORS;
const deep = (i: number) => shade(C[i], 0.82); // outfits a bit stronger than the pastel signature colors

/** The raccoons to choose from (index = raccoon number; names are in the i18n dictionaries). */
export const RACCOONS: RaccoonSpec[] = [
  { fur: 0x9a9aa3, outfit: 'tshirt', outfitColor: deep(0), hat: 'cap', hatColor: PAL.coral, accessory: 'none' },
  { fur: 0xb59a80, outfit: 'dress', outfitColor: deep(1), hat: 'bow', hatColor: PAL.coral, accessory: 'freckles', girl: true },
  { fur: 0x7f8795, outfit: 'overalls', outfitColor: deep(2), hat: 'straw', hatColor: PAL.mustard, accessory: 'none' },
  { fur: 0xb0a596, outfit: 'striped', outfitColor: deep(3), hat: 'none', hatColor: 0, accessory: 'glasses' },
  { fur: 0x9fa0a8, outfit: 'hoodie', outfitColor: deep(4), hat: 'beanie', hatColor: PAL.teal, accessory: 'none' },
  { fur: 0xcbb8ae, outfit: 'dress', outfitColor: deep(5), hat: 'flower', hatColor: 0xfff6e6, accessory: 'none', girl: true },
  { fur: 0x939a8f, outfit: 'tshirt', outfitColor: deep(6), hat: 'headband', hatColor: PAL.coral, accessory: 'scarf', girl: true },
  { fur: 0xb58a6c, outfit: 'overalls', outfitColor: deep(7), hat: 'cap', hatColor: PAL.teal, accessory: 'freckles' },
  { fur: 0x9b98a8, outfit: 'striped', outfitColor: deep(8), hat: 'crown', hatColor: PAL.mustard, accessory: 'bowtie' },
  { fur: 0xaaa290, outfit: 'hoodie', outfitColor: deep(9), hat: 'none', hatColor: 0, accessory: 'glasses', girl: true },
  // in costumes
  { fur: 0xa87f66, outfit: 'pirate', outfitColor: deep(10), hat: 'pirateHat', hatColor: 0x39434f, accessory: 'eyepatch', girl: true },
  { fur: 0xb9bcc9, outfit: 'spacesuit', outfitColor: deep(11), hat: 'bubble', hatColor: deep(11), accessory: 'none', girl: true },
  { fur: 0x86808f, outfit: 'robe', outfitColor: deep(12), hat: 'witchHat', hatColor: shade(C[12], 0.6), accessory: 'none', girl: true },
  { fur: 0xd6c6b4, outfit: 'tutu', outfitColor: deep(13), hat: 'bun', hatColor: C[13], accessory: 'none', girl: true },
  { fur: 0x9c8f88, outfit: 'hero', outfitColor: deep(14), hat: 'star', hatColor: PAL.coral, accessory: 'none', girl: true },
  { fur: 0xa8937c, outfit: 'bee', outfitColor: C[15], hat: 'antennae', hatColor: C[15], accessory: 'none', girl: true },
  { fur: 0x8d919c, outfit: 'armor', outfitColor: 0x5f86b8, hat: 'knight', hatColor: PAL.coral, accessory: 'none' },
  { fur: 0xc2ab98, outfit: 'chef', outfitColor: deep(17), hat: 'chefHat', hatColor: 0xffffff, accessory: 'mustache' },
  { fur: 0xa37a5c, outfit: 'cowboy', outfitColor: 0x7c9cc4, hat: 'cowboyHat', hatColor: 0xb07a4a, accessory: 'none' },
  { fur: 0x9aa39b, outfit: 'dino', outfitColor: deep(19), hat: 'dinoHood', hatColor: deep(19), accessory: 'none' },
];

/** The helper: a grey raccoon in a white apron. */
export const HELPER_SPEC: RaccoonSpec = { fur: 0xa8a8a8, outfit: 'apron', outfitColor: 0xffffff, hat: 'none', hatColor: 0, accessory: 'none' };

/** Little raccoons from the school bus who play with the ball (drawn smaller). */
export const KID_SPECS: RaccoonSpec[] = [
  { fur: 0xa3a0a8, outfit: 'tshirt', outfitColor: PAL.teal, hat: 'cap', hatColor: PAL.mustard, accessory: 'none' },
  { fur: 0xaca294, outfit: 'dress', outfitColor: PAL.coral, hat: 'bow', hatColor: PAL.mustard, accessory: 'freckles' },
  { fur: 0x979ca6, outfit: 'striped', outfitColor: 0x8f86b8, hat: 'beanie', hatColor: PAL.coral, accessory: 'none' },
];

/** Base drawing size; textures are W x H times the scale, feet at the bottom center. */
export const RACCOON_W = 90;
export const RACCOON_H = 130;
const OY = 24; // room above the head for hats
const INK = PAL.outline;

/** Draws a raccoon facing the viewer. */
export function drawRaccoon(g: G, spec: RaccoonSpec, scale: number): void {
  const X = (x: number) => x * scale;
  const Y = (y: number) => (y + OY) * scale;
  const R = (r: number) => r * scale;
  const lw = Math.max(2, 3 * scale);
  const poly = (pts: number[][], fill: number, stroke = true) => {
    const v = pts.map(([x, y]) => new Phaser.Math.Vector2(X(x), Y(y)));
    g.fillStyle(fill, 1).fillPoints(v, true);
    if (stroke) g.lineStyle(lw, INK, 1).strokePoints(v, true);
  };
  const circle = (x: number, y: number, r: number, fill: number, stroke = true) => {
    g.fillStyle(fill, 1).fillCircle(X(x), Y(y), R(r));
    if (stroke) g.lineStyle(lw, INK, 1).strokeCircle(X(x), Y(y), R(r));
  };
  const ellipse = (x: number, y: number, w: number, h: number, fill: number, stroke = true) => {
    g.fillStyle(fill, 1).fillEllipse(X(x), Y(y), R(w), R(h));
    if (stroke) g.lineStyle(lw, INK, 1).strokeEllipse(X(x), Y(y), R(w), R(h));
  };
  const pen = new Pen(g, 0, OY * scale, scale, scale, lw);
  const fur = spec.fur;
  const oc = spec.outfitColor;

  // hood, cape and tail behind everything
  drawCostumeBack(pen, spec);
  if (spec.outfit === 'hoodie') circle(40, 42, 29, shade(oc, 0.8));
  ellipse(66, 72, 22, 40, shade(fur, 0.8));
  g.fillStyle(INK, 1).fillRect(X(56), Y(61), R(20), R(5)).fillRect(X(56), Y(75), R(20), R(5));

  // body and feet
  ellipse(40, 78, 46, 44, fur);
  ellipse(40, 82, 26, 26, shade(fur, 1.22), false); // belly
  ellipse(28, 99, 16, 8, shade(fur, 0.6), false);
  ellipse(52, 99, 16, 8, shade(fur, 0.6), false);

  // outfit
  switch (spec.outfit) {
    case 'tshirt':
    case 'striped':
    case 'hoodie':
      ellipse(18, 72, 12, 16, oc); // sleeves
      ellipse(62, 72, 12, 16, oc);
      poly(bodyBand(59, spec.outfit === 'hoodie' ? 92 : 88), oc);
      if (spec.outfit === 'striped') {
        g.fillStyle(0xffffff, 0.85);
        for (const y of [66, 74, 82]) g.fillRect(X(19), Y(y), R(42), R(3.5));
        g.lineStyle(lw, INK, 1).strokePoints(bodyBand(59, 88).map(([x, y]) => new Phaser.Math.Vector2(X(x), Y(y))), true);
      }
      if (spec.outfit === 'hoodie') poly([[31, 80], [49, 80], [47, 89], [33, 89]], shade(oc, 0.85)); // pocket
      break;
    case 'dress':
      ellipse(19, 71, 10, 12, oc);
      ellipse(61, 71, 10, 12, oc);
      poly(bodyBand(60, 84), oc);
      poly([[19, 82], [61, 82], [70, 100], [10, 100]], oc);
      g.fillStyle(0xffffff, 0.8);
      for (const x of [22, 34, 46, 58]) g.fillCircle(X(x), Y(93), R(2.5)); // polka dots
      break;
    case 'overalls':
      poly(bodyBand(80, 100), oc);
      poly([[30, 64], [50, 64], [50, 82], [30, 82]], oc);
      g.lineStyle(R(4), shade(oc, 0.7), 1).lineBetween(X(25), Y(60), X(31), Y(66)).lineBetween(X(55), Y(60), X(49), Y(66));
      circle(33, 68, 2, PAL.mustard, false);
      circle(47, 68, 2, PAL.mustard, false);
      break;
    case 'jacket': {
      // puffy, with quilting, a zip and a fur collar
      ellipse(16, 75, 16, 25, oc);
      ellipse(64, 75, 16, 25, oc);
      poly(bodyBand(58, 96), oc);
      g.lineStyle(R(2), shade(oc, 0.65), 1);
      for (const y of [71, 80, 89]) g.lineBetween(X(21), Y(y), X(59), Y(y));
      g.lineStyle(R(3), PAL.mustard, 1).lineBetween(X(40), Y(62), X(40), Y(95));
      for (const x of [23, 31, 40, 49, 57]) circle(x, 63, 6, 0xfffaf0);
      break;
    }
    case 'apron':
      poly([[27, 70], [53, 70], [53, 96], [27, 96]], oc);
      break;
    default: {
      const sleeve = sleeveColor(spec);
      if (sleeve !== null) {
        ellipse(18, 72, 12, 16, sleeve);
        ellipse(62, 72, 12, 16, sleeve);
      }
      drawCostumeBody(pen, spec);
    }
  }

  // ears and head
  drawHeadBack(pen, spec);
  for (const ex of hidesEars(spec) ? [] : [-17, 17]) {
    circle(40 + ex, 20, 10, fur);
    g.fillStyle(INK, 1).fillCircle(X(40 + ex), Y(20), R(4));
  }
  circle(40, 40, 24, fur);
  ellipse(40, 50, 26, 16, shade(fur, 1.3), false); // muzzle
  g.fillStyle(maskColor(spec), 1).fillEllipse(X(40), Y(37), R(42), R(14)); // the mask
  circle(31, 37, 5, 0xffffff, false);
  circle(49, 37, 5, 0xffffff, false);
  circle(32, 37.5, 2.6, INK, false);
  circle(50, 37.5, 2.6, INK, false);
  g.fillStyle(0xf2a6b8, 0.55).fillCircle(X(24), Y(48), R(4)).fillCircle(X(56), Y(48), R(4)); // cheeks
  circle(40, 47, 3.5, INK, false); // nose
  g.lineStyle(R(2), INK, 1).beginPath().arc(X(40), Y(50), R(5), 0.3, Math.PI - 0.3).strokePath(); // smile

  // accessory
  switch (spec.accessory) {
    case 'glasses':
      g.lineStyle(R(2.5), 0xffffff, 1).strokeCircle(X(31), Y(37), R(7)).strokeCircle(X(49), Y(37), R(7)).lineBetween(X(38), Y(37), X(42), Y(37));
      break;
    case 'scarf':
      poly([[22, 59], [58, 59], [56, 66], [24, 66]], PAL.coral);
      poly([[48, 64], [55, 64], [57, 80], [50, 80]], shade(PAL.coral, 0.85));
      break;
    case 'bowtie':
      poly([[40, 62], [31, 57], [31, 67]], PAL.coral);
      poly([[40, 62], [49, 57], [49, 67]], PAL.coral);
      circle(40, 62, 2.5, shade(PAL.coral, 0.7), false);
      break;
    case 'freckles':
      g.fillStyle(shade(fur, 0.55), 1);
      for (const [x, y] of [[22, 45], [26, 49], [20, 50], [58, 45], [54, 49], [60, 50]]) g.fillCircle(X(x), Y(y), R(1.2));
      break;
    default:
      break;
  }

  // hat
  const hc = spec.hatColor;
  switch (spec.hat) {
    case 'cap':
      poly([[17, 26], [20, 14], [30, 7], [50, 7], [60, 14], [63, 26]], hc);
      poly([[56, 22], [78, 24], [76, 29], [56, 28]], shade(hc, 0.8)); // brim to the side
      circle(40, 7, 2.5, shade(hc, 0.7), false);
      break;
    case 'beanie':
      poly([[16, 26], [18, 12], [28, 3], [52, 3], [62, 12], [64, 26]], hc);
      poly([[15, 21], [65, 21], [65, 28], [15, 28]], shade(hc, 0.8));
      circle(40, 0, 6, 0xffffff);
      break;
    case 'bow':
      poly([[52, 14], [42, 6], [42, 22]], hc);
      poly([[52, 14], [62, 6], [62, 22]], hc);
      circle(52, 14, 3.5, shade(hc, 0.75));
      break;
    case 'flower':
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        circle(54 + Math.cos(a) * 6, 16 + Math.sin(a) * 6, 4.5, hc);
      }
      circle(54, 16, 3.5, PAL.mustard);
      break;
    case 'straw':
      ellipse(40, 21, 74, 14, hc);
      poly([[24, 21], [27, 5], [53, 5], [56, 21]], hc);
      poly([[25, 14], [55, 14], [56, 20], [24, 20]], PAL.coral);
      break;
    case 'crown':
      poly([[24, 20], [24, 4], [32, 12], [40, 1], [48, 12], [56, 4], [56, 20]], hc);
      circle(40, 14, 2.5, PAL.coral, false);
      break;
    case 'headband':
      g.lineStyle(R(6), hc, 1).beginPath().arc(X(40), Y(40), R(24), Math.PI * 1.08, Math.PI * 1.92).strokePath();
      break;
    default:
      break;
  }
  drawHeadFront(pen, spec);
}
