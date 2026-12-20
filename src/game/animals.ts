import Phaser from 'phaser';
import { PAL, shade } from '../scene/palette';

type G = Phaser.GameObjects.Graphics;

/** Animals that drop by as a friend (not raccoons); names are in the i18n dictionaries ('friend.<kind>'). */
export const FRIEND_ANIMALS = ['fox', 'bunny', 'bear', 'cat', 'hedgehog'] as const;
export type FriendAnimal = (typeof FRIEND_ANIMALS)[number];

const INK = PAL.outline;
const OY = 16; // same box as the raccoons (RACCOON_W x RACCOON_H), feet at the bottom
const EAR_PINK = 0xf2a6b8;

interface Look {
  fur: number;
  light: number; // muzzle, belly
  scarf: number;
}

const LOOKS: Record<FriendAnimal, Look> = {
  fox: { fur: 0xe8873a, light: 0xfff4e6, scarf: PAL.teal },
  bunny: { fur: 0xebe4da, light: 0xffffff, scarf: PAL.coral },
  bear: { fur: 0x9a6b45, light: 0xd9b48a, scarf: PAL.mustard },
  cat: { fur: 0xf0b05a, light: 0xfff1d8, scarf: 0x8f86b8 },
  hedgehog: { fur: 0x8a6a52, light: 0xf1dcc0, scarf: PAL.coral },
};

/** Draws a friend animal facing the viewer, in the same size and style as the raccoons. */
export function drawFriendAnimal(g: G, kind: FriendAnimal, scale: number): void {
  const X = (x: number) => x * scale;
  const Y = (y: number) => (y + OY) * scale;
  const R = (r: number) => r * scale;
  const lw = Math.max(2, 3 * scale);
  const v = (pts: number[][]) => pts.map(([x, y]) => new Phaser.Math.Vector2(X(x), Y(y)));
  const poly = (pts: number[][], fill: number, stroke = true) => {
    g.fillStyle(fill, 1).fillPoints(v(pts), true);
    if (stroke) g.lineStyle(lw, INK, 1).strokePoints(v(pts), true);
  };
  const circle = (x: number, y: number, r: number, fill: number, stroke = true) => {
    g.fillStyle(fill, 1).fillCircle(X(x), Y(y), R(r));
    if (stroke) g.lineStyle(lw, INK, 1).strokeCircle(X(x), Y(y), R(r));
  };
  const ellipse = (x: number, y: number, w: number, h: number, fill: number, stroke = true) => {
    g.fillStyle(fill, 1).fillEllipse(X(x), Y(y), R(w), R(h));
    if (stroke) g.lineStyle(lw, INK, 1).strokeEllipse(X(x), Y(y), R(w), R(h));
  };
  const { fur, light, scarf } = LOOKS[kind];

  // behind the body: tails, the hedgehog's spikes
  switch (kind) {
    case 'fox':
      poly([[54, 92], [62, 70], [74, 56], [80, 62], [78, 80], [66, 96]], fur);
      poly([[74, 56], [80, 62], [79, 70], [72, 62]], light);
      break;
    case 'cat':
      g.lineStyle(R(9), INK, 1).beginPath().arc(X(59), Y(80), R(12), Math.PI * 0.5, Math.PI * 1.65, true).strokePath();
      g.lineStyle(R(5.5), fur, 1).beginPath().arc(X(59), Y(80), R(12), Math.PI * 0.5, Math.PI * 1.65, true).strokePath();
      break;
    case 'bunny':
      circle(62, 92, 8, light);
      break;
    case 'hedgehog': {
      const spikes: number[][] = [];
      for (let k = 0; k <= 16; k++) {
        const a = Math.PI * (0.92 + (k / 16) * 1.16);
        const r = k % 2 ? 31 : 41;
        spikes.push([40 + Math.cos(a) * r * 1.05, 66 + Math.sin(a) * r]);
      }
      spikes.push([66, 96], [14, 96]);
      poly(spikes, shade(fur, 0.75));
      const crown: number[][] = [];
      for (let k = 0; k <= 14; k++) {
        const a = Math.PI * (1.0 + (k / 14) * 1.0);
        const r = k % 2 ? 26 : 34;
        crown.push([40 + Math.cos(a) * r, 42 + Math.sin(a) * r]);
      }
      poly(crown, shade(fur, 0.75));
      break;
    }
    default:
      break;
  }

  // body and feet
  ellipse(40, 78, 46, 44, fur);
  ellipse(40, 82, 26, 26, light, false);
  ellipse(28, 99, 16, 8, shade(fur, 0.6), false);
  ellipse(52, 99, 16, 8, shade(fur, 0.6), false);
  ellipse(18, 76, 11, 18, fur); // arms
  ellipse(62, 76, 11, 18, fur);

  // ears
  switch (kind) {
    case 'fox':
    case 'cat':
      for (const s of [-1, 1]) {
        const ex = 40 + s * 15;
        poly([[ex - 9, 28], [ex + s * 4, kind === 'fox' ? 2 : 8], [ex + 9, 28]], fur);
        poly([[ex - 4, 25], [ex + s * 3, kind === 'fox' ? 10 : 14], [ex + 4, 25]], kind === 'fox' ? INK : EAR_PINK, false);
      }
      break;
    case 'bunny':
      for (const s of [-1, 1]) {
        ellipse(40 + s * 10, 4, 13, 38, fur);
        ellipse(40 + s * 10, 6, 6, 28, EAR_PINK, false);
      }
      break;
    case 'bear':
    case 'hedgehog':
      for (const s of [-1, 1]) {
        circle(40 + s * 18, 21, kind === 'bear' ? 9 : 6, fur);
        circle(40 + s * 18, 21, kind === 'bear' ? 4.5 : 3, shade(fur, 0.7), false);
      }
      break;
  }

  // head
  circle(40, 40, 24, fur);
  switch (kind) {
    case 'fox':
      poly([[17, 42], [40, 38], [63, 42], [48, 58], [40, 60], [32, 58]], light, false); // white cheeks
      break;
    case 'cat':
      g.fillStyle(shade(fur, 0.75), 1);
      for (const dx of [-6, 0, 6]) g.fillRect(X(39 + dx), Y(17), R(2.5), R(8)); // forehead stripes
      ellipse(40, 50, 22, 13, light, false);
      break;
    case 'hedgehog':
      // light face under the spiky cap, with a pointy little snout
      g.fillStyle(light, 1).fillEllipse(X(40), Y(45), R(40), R(30));
      poly([[25, 36], [31, 31], [37, 35], [43, 30], [49, 35], [55, 31], [57, 38], [23, 38]], light, false);
      break;
    default:
      ellipse(40, 50, 26, 16, light, false); // muzzle
      break;
  }

  // face: eyes, cheeks, nose, smile
  circle(31, 38, 3.2, INK, false);
  circle(49, 38, 3.2, INK, false);
  g.fillStyle(0xffffff, 1).fillCircle(X(32), Y(37), R(1.1)).fillCircle(X(50), Y(37), R(1.1));
  g.fillStyle(EAR_PINK, 0.6).fillCircle(X(24), Y(47), R(4)).fillCircle(X(56), Y(47), R(4));
  circle(40, 46, kind === 'hedgehog' ? 4 : 3, kind === 'bunny' ? EAR_PINK : INK, false);
  g.lineStyle(R(2), INK, 1).beginPath().arc(X(40), Y(49), R(5), 0.3, Math.PI - 0.3).strokePath();
  if (kind === 'bunny') poly([[38, 53], [42, 53], [42, 57], [38, 57]], 0xffffff); // front teeth
  if (kind === 'cat') {
    g.lineStyle(R(1.5), INK, 0.8);
    for (const s of [-1, 1]) for (const dy of [-2, 2]) g.lineBetween(X(40 + s * 8), Y(48 + dy), X(40 + s * 20), Y(47 + dy * 2));
  }

  // a scarf, so the friend looks ready for a visit
  poly([[22, 60], [58, 60], [56, 67], [24, 67]], scarf);
  poly([[46, 65], [53, 65], [55, 81], [48, 81]], shade(scarf, 0.85));
}
