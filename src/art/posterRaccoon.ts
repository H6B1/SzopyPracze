import Phaser from 'phaser';
import { drawCostumeBack, drawCostumeBody, drawHeadBack, drawHeadFront, hidesEars, maskColor, Pen, sleeveColor } from '../game/costumes';
import type { RaccoonSpec } from '../game/raccoons';
import { PAL, shade } from '../scene/palette';
import { giveVolume } from './paint';

type G = Phaser.GameObjects.Graphics;
type P = [number, number];

/** Big illustrated raccoon (mode screen): same look as the game raccoons, but with arms, legs and faces. */
export interface PosterPose {
  handL: P; // hand positions in base units (the raccoon's left = screen left)
  handR: P;
  footL: P;
  footR: P;
  face: 'panic' | 'happy';
}

/** Base drawing box; the texture is (POSTER_W x POSTER_H) * scale, feet at the bottom center. */
export const POSTER_W = 280;
export const POSTER_H = 370;
const OY = 100; // room above the ears for hats and raised hands
const INK = PAL.outline;
const TONGUE = 0xf08a9c;
const SHADOW = 0x1c1e46;

export const POSES = {
  // running with laundry held up over the head (two strides)
  runUpA: { handL: [38, 22], handR: [222, 22], footL: [58, 336], footR: [188, 312], face: 'panic' },
  runUpB: { handL: [42, 30], handR: [218, 14], footL: [82, 312], footR: [206, 336], face: 'panic' },
  // running and waving a wet shirt like a flag behind, the other arm pumping
  runFlagA: { handL: [14, 40], handR: [232, 236], footL: [58, 336], footR: [188, 312], face: 'panic' },
  runFlagB: { handL: [20, 54], handR: [222, 252], footL: [82, 312], footR: [206, 336], face: 'panic' },
  // running with an armful of laundry in front
  runCarryA: { handL: [104, 232], handR: [158, 226], footL: [58, 336], footR: [188, 312], face: 'panic' },
  runCarryB: { handL: [100, 226], handR: [162, 232], footL: [82, 312], footR: [206, 336], face: 'panic' },
  // holding one end of a sheet (to the right) and waving
  holdSheet: { handL: [34, 92], handR: [262, 178], footL: [92, 338], footR: [170, 338], face: 'happy' },
} satisfies Record<string, PosterPose>;

export type PoseName = keyof typeof POSES;

export function drawPosterRaccoon(g: G, spec: RaccoonSpec, pose: PosterPose, scale: number): void {
  const X = (x: number) => x * scale;
  const Y = (y: number) => (y + OY) * scale;
  const R = (r: number) => r * scale;
  const lw = 4.5 * scale;
  const v = (pts: P[]) => pts.map(([x, y]) => new Phaser.Math.Vector2(X(x), Y(y)));
  const poly = (pts: P[], fill: number) => {
    g.fillStyle(fill, 1).fillPoints(v(pts), true);
    g.lineStyle(lw, INK, 1).strokePoints(v(pts), true);
  };
  const ellipse = (x: number, y: number, w: number, h: number, fill: number, stroke = true) => {
    g.fillStyle(fill, 1).fillEllipse(X(x), Y(y), R(w), R(h));
    if (stroke) g.lineStyle(lw, INK, 1).strokeEllipse(X(x), Y(y), R(w), R(h));
  };
  const circle = (x: number, y: number, r: number, fill: number, stroke = true) => ellipse(x, y, r * 2, r * 2, fill, stroke);
  /** Rounded limb with an ink outline: an outlined capsule from a to b. */
  const limb = (a: P, b: P, w: number, fill: number) => {
    const capsule = (width: number, color: number) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * (width / 2);
      const ny = (dx / len) * (width / 2);
      g.fillStyle(color, 1).fillPoints(
        v([
          [a[0] + nx, a[1] + ny],
          [b[0] + nx, b[1] + ny],
          [b[0] - nx, b[1] - ny],
          [a[0] - nx, a[1] - ny],
        ]),
        true,
      );
      g.fillCircle(X(a[0]), Y(a[1]), R(width / 2)).fillCircle(X(b[0]), Y(b[1]), R(width / 2));
    };
    capsule(w + 9, INK);
    capsule(w, fill);
  };

  const fur = spec.fur;
  const dark = shade(fur, 0.55);
  const oc = spec.outfitColor;
  // the costumes are drawn in the small raccoon's units, over this body and this head
  const onBody = new Pen(g, X(130 - 40 * 3), Y(248 - 78 * 3.4), R(3), R(3.4), lw);
  const onHead = new Pen(g, X(130 - 40 * 3.33), Y(112 - 40 * 3.33), R(3.33), R(3.33), lw);

  drawCostumeBack(onBody, spec);

  // striped bushy tail behind everything, sweeping out to the right
  const tail: P[] = [];
  for (let i = 0; i <= 28; i++) {
    const k = i / 28;
    const u = 1 - k;
    tail.push([u * u * 170 + 2 * u * k * 268 + k * k * 250, u * u * 282 + 2 * u * k * 280 + k * k * 170]);
  }
  const tailR = (k: number) => 20 + 12 * Math.sin(Math.PI * Math.min(1, k * 1.1));
  tail.forEach(([x, y], i) => g.fillStyle(INK, 1).fillCircle(X(x), Y(y), R(tailR(i / 28) + 4.5)));
  tail.forEach(([x, y], i) => {
    const band = Math.floor((i / 28) * 6);
    g.fillStyle(band % 2 === 1 || band === 5 ? INK : shade(fur, 1.1), 1).fillCircle(X(x), Y(y), R(tailR(i / 28)));
  });

  // legs and feet
  for (const [hip, foot] of [
    [[106, 286], pose.footL],
    [[154, 286], pose.footR],
  ] as [P, P][]) {
    limb(hip, foot, 30, dark);
    ellipse(foot[0], foot[1] + 4, 46, 22, shade(fur, 0.4));
  }

  // body with a shirt in the raccoon's color
  ellipse(130, 248, 138, 150, fur);
  ellipse(130, 266, 82, 94, shade(fur, 1.25), false);
  const band: P[] = [];
  const half = (y: number) => 69 * Math.sqrt(Math.max(0, 1 - ((y - 248) / 75) ** 2));
  for (let y = 188; y <= 262; y += 6) band.push([130 + half(y), y]);
  for (let y = 262; y >= 188; y -= 6) band.push([130 - half(y), y]);
  poly(band, oc);
  drawCostumeBody(onBody, spec);
  if (spec.outfit === 'striped') {
    g.fillStyle(0xffffff, 0.8);
    for (const y of [206, 226, 246]) g.fillRect(X(130 - half(y) + 6), Y(y), R(half(y) * 2 - 12), R(7));
  }

  // arms: a sleeve near the shoulder, fur below, dark paws
  for (const [shoulder, hand] of [
    [[72, 206], pose.handL],
    [[188, 206], pose.handR],
  ] as [P, P][]) {
    const elbow: P = [shoulder[0] + (hand[0] - shoulder[0]) * 0.35, shoulder[1] + (hand[1] - shoulder[1]) * 0.35];
    limb(shoulder, hand, 26, fur);
    limb(shoulder, elbow, 34, sleeveColor(spec) ?? fur);
    circle(hand[0], hand[1], 15, shade(fur, 0.45));
  }

  g.fillStyle(SHADOW, 0.22).fillEllipse(X(134), Y(194), R(112), R(40)); // the head's shadow on the body

  // head: ears, face, the mask
  drawHeadBack(onHead, spec);
  for (const ex of hidesEars(spec) ? [] : [72, 188]) {
    circle(ex, 52, 28, fur);
    g.fillStyle(INK, 1).fillCircle(X(ex), Y(52), R(13));
  }
  circle(130, 112, 80, fur);
  ellipse(130, 146, 96, 62, shade(fur, 1.3), false); // muzzle
  g.fillStyle(maskColor(spec), 1).fillEllipse(X(130), Y(106), R(176), R(54)); // the mask
  g.fillStyle(0xf2a6b8, 0.6).fillCircle(X(80), Y(146), R(13)).fillCircle(X(180), Y(146), R(13)); // cheeks

  if (pose.face === 'panic') {
    // wide eyes with tiny pupils, worried brows, open panting mouth
    ellipse(100, 104, 34, 40, 0xffffff, false);
    ellipse(160, 104, 34, 40, 0xffffff, false);
    g.fillStyle(INK, 1).fillCircle(X(104), Y(101), R(9)).fillCircle(X(164), Y(101), R(9));
    g.fillStyle(0xffffff, 1).fillCircle(X(101), Y(97), R(3.2)).fillCircle(X(161), Y(97), R(3.2)); // light in the eyes
    g.lineStyle(R(7), INK, 1).lineBetween(X(78), Y(72), X(112), Y(62)).lineBetween(X(148), Y(62), X(182), Y(72));
    ellipse(130, 170, 40, 32, INK, false);
    ellipse(130, 178, 22, 12, TONGUE, false);
  } else {
    // happy closed eyes and a big smile
    g.lineStyle(R(7), 0xffffff, 1);
    g.beginPath().arc(X(100), Y(112), R(13), Math.PI * 1.1, Math.PI * 1.9).strokePath();
    g.beginPath().arc(X(160), Y(112), R(13), Math.PI * 1.1, Math.PI * 1.9).strokePath();
    g.fillStyle(INK, 1).beginPath().arc(X(130), Y(156), R(24), 0, Math.PI).closePath().fillPath();
    ellipse(130, 172, 22, 10, TONGUE, false);
  }
  ellipse(130, 140, 28, 18, INK, false); // nose
  g.fillStyle(0xffffff, 0.7).fillEllipse(X(124), Y(136), R(8), R(5));

  // a few hats so players recognize their raccoon
  const hc = spec.hatColor;
  switch (spec.hat) {
    case 'cap':
      poly([[66, 70], [74, 42], [100, 28], [160, 28], [186, 42], [194, 70]], hc);
      poly([[170, 60], [236, 66], [232, 80], [170, 76]], shade(hc, 0.8));
      break;
    case 'beanie':
      poly([[62, 72], [68, 38], [96, 20], [164, 20], [192, 38], [198, 72]], hc);
      poly([[60, 58], [200, 58], [200, 76], [60, 76]], shade(hc, 0.8));
      circle(130, 14, 15, 0xffffff);
      break;
    case 'bow':
      poly([[164, 40], [136, 20], [136, 62]], hc);
      poly([[164, 40], [192, 20], [192, 62]], hc);
      circle(164, 40, 9, shade(hc, 0.75));
      break;
    case 'straw':
      ellipse(130, 58, 220, 40, hc);
      poly([[84, 58], [92, 16], [168, 16], [176, 58]], hc);
      poly([[86, 40], [174, 40], [176, 54], [84, 54]], PAL.coral);
      break;
    case 'flower':
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        circle(170 + Math.cos(a) * 15, 40 + Math.sin(a) * 15, 11, hc);
      }
      circle(170, 40, 9, PAL.mustard);
      break;
    case 'crown':
      poly([[86, 56], [86, 14], [108, 34], [130, 6], [152, 34], [174, 14], [174, 56]], hc);
      break;
    case 'headband':
      g.lineStyle(R(16), hc, 1).beginPath().arc(X(130), Y(112), R(80), Math.PI * 1.1, Math.PI * 1.9).strokePath();
      break;
    default:
      break;
  }
  if (spec.accessory === 'glasses') {
    g.lineStyle(R(6), 0xffffff, 1).strokeCircle(X(100), Y(104), R(22)).strokeCircle(X(160), Y(104), R(22)).lineBetween(X(122), Y(104), X(138), Y(104));
  }
  drawHeadFront(onHead, spec);
}

/** Paints light on a poster raccoon baked into a canvas texture: on the head and on the belly. */
export function lightPosterRaccoon(scene: Phaser.Scene, key: string, scale: number): void {
  giveVolume(scene, key, Math.round(26 * scale), [
    { x: 92 * scale, y: (62 + OY) * scale, r: 105 * scale, alpha: 0.55 },
    { x: 104 * scale, y: (226 + OY) * scale, r: 80 * scale, alpha: 0.4 },
  ]);
}

/** Texture size for a poster raccoon at the given scale. */
export function posterSize(scale: number): { w: number; h: number } {
  return { w: Math.ceil(POSTER_W * scale), h: Math.ceil((POSTER_H + OY) * scale) };
}
