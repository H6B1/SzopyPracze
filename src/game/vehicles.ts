import Phaser from 'phaser';
import type { Season } from '../config';
import { snowCap } from '../scene/drawProps';
import { PAL, shade } from '../scene/palette';
import type { BusKind } from '../scene/season';
import { bake, fillOutlined, TEX } from './textures';
import type { Lane } from './Traffic';

type G = Phaser.GameObjects.Graphics;

const INK = PAL.outline;
const HUB = 0xd9d9d9;
const LAMP = 0xfff3b0;
const FUR = 0xa3a0a8;
const LEAVES = [0xe0a02f, 0xd96a2b, 0xb4432a];
const PUMPKIN = 0xe8842a;
const PINE = 0x3f7a4a;

/** Height of a plain car. Every vehicle stands on the bottom edge of its texture, whatever it carries on the roof. */
const CAR_H = 92;
/** How far above the bottom edge the vehicles touch the middle of their lane. */
const WHEEL_BASE = 18;

export interface VehicleSpec {
  w: number;
  h: number;
  /** Takes its time to cross the screen; only in the lane next to the sidewalk, where nothing gets stuck behind it. */
  slow?: boolean;
  /** Drawn driving to the right. No writing on it: in the other lane it is mirrored. */
  draw(g: G): void;
}

// ---- parts ----

function wheel(g: G, x: number, y: number, r = 18): void {
  g.fillStyle(INK, 1).fillCircle(x, y, r);
  g.fillStyle(HUB, 1).fillCircle(x, y, r * 0.44);
}

function disc(g: G, x: number, y: number, r: number, fill: number, lw = 2): void {
  g.fillStyle(fill, 1).fillCircle(x, y, r);
  g.lineStyle(lw, INK, 1).strokeCircle(x, y, r);
}

function oval(g: G, x: number, y: number, w: number, h: number, fill: number, lw = 2.5): void {
  g.fillStyle(fill, 1).fillEllipse(x, y, w, h);
  g.lineStyle(lw, INK, 1).strokeEllipse(x, y, w, h);
}

/** Draws something moved down by `dy` (room for the load on the roof). */
function below(g: G, dy: number, draw: () => void): void {
  g.save();
  g.translateCanvas(0, dy);
  draw();
  g.restore();
}

/** Snow lying along a roof. */
function snowRoof(g: G, x0: number, x1: number, y: number): void {
  const n = Math.max(1, Math.round((x1 - x0) / 44));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) snowCap(g, x0 + (i + 0.5) * w, y, w * 1.05);
}

/** Cartoon car: body, cabin, windows, wheels (222 x 92). */
function car(g: G, paint: number): void {
  fillOutlined(g, [[8, 70], [8, 46], [30, 40], [62, 14], [140, 14], [170, 40], [210, 46], [214, 70]], paint);
  g.fillStyle(shade(paint, 0.8), 1).fillRect(10, 58, 202, 10);
  fillOutlined(g, [[70, 22], [102, 22], [102, 40], [52, 40]], PAL.glass, 2);
  fillOutlined(g, [[110, 22], [136, 22], [158, 40], [110, 40]], PAL.glass, 2);
  g.fillStyle(LAMP, 1).fillCircle(206, 52, 6);
  wheel(g, 52, 72);
  wheel(g, 170, 72);
}

function roofRack(g: G): void {
  g.lineStyle(4, INK, 1).lineBetween(74, 14, 74, 5).lineBetween(130, 14, 130, 5).lineBetween(66, 5, 138, 5);
}

/** Pickup: cabin in front, an open bed at the back from x = 10 to 116 with its edge at y = 40 (222 x 92). */
function pickup(g: G, paint: number): void {
  fillOutlined(g, [[8, 70], [8, 40], [118, 40], [118, 14], [166, 14], [188, 40], [212, 46], [216, 70]], paint);
  g.fillStyle(shade(paint, 0.8), 1).fillRect(10, 58, 204, 10);
  g.lineStyle(2, INK, 1).lineBetween(118, 40, 118, 68);
  fillOutlined(g, [[128, 22], [161, 22], [176, 40], [128, 40]], PAL.glass, 2);
  g.fillStyle(LAMP, 1).fillCircle(208, 53, 6);
  wheel(g, 52, 72);
  wheel(g, 170, 72);
}

function bicycle(g: G, x: number, y: number, s: number, color: number): void {
  const p = (dx: number, dy: number) => [x + dx * s, y + dy * s] as const;
  for (const dx of [-24, 24]) {
    const [cx, cy] = p(dx, 0);
    g.lineStyle(Math.max(2.5, 4 * s), INK, 1).strokeCircle(cx, cy, 17 * s);
    g.lineStyle(1, INK, 0.5);
    for (let a = 0; a < Math.PI; a += Math.PI / 4) g.lineBetween(cx - Math.cos(a) * 16 * s, cy - Math.sin(a) * 16 * s, cx + Math.cos(a) * 16 * s, cy + Math.sin(a) * 16 * s);
  }
  g.lineStyle(Math.max(3, 5 * s), color, 1);
  const bar = (a: readonly [number, number], b: readonly [number, number]) => g.lineBetween(a[0], a[1], b[0], b[1]);
  bar(p(-24, 0), p(-2, 0));
  bar(p(-24, 0), p(-9, -26));
  bar(p(-9, -26), p(-2, 0));
  bar(p(-9, -26), p(17, -28));
  bar(p(-2, 0), p(17, -28));
  bar(p(24, 0), p(15, -38));
  g.lineStyle(Math.max(3, 5 * s), INK, 1);
  bar(p(-16, -33), p(-3, -33)); // saddle
  bar(p(-9, -33), p(-9, -26));
  bar(p(15, -38), p(6, -42)); // handlebar
}

/** Head of a raccoon looking to the right. */
function raccoonHead(g: G, x: number, y: number, r: number): void {
  disc(g, x - r * 0.55, y - r * 0.8, r * 0.4, FUR);
  disc(g, x + r * 0.35, y - r * 0.9, r * 0.4, FUR);
  oval(g, x + r * 0.75, y + r * 0.3, r * 1.1, r * 0.7, shade(FUR, 1.3), 2);
  disc(g, x, y, r, FUR);
  g.fillStyle(shade(FUR, 1.3), 1).fillEllipse(x + r * 0.7, y + r * 0.32, r * 0.9, r * 0.56);
  g.fillStyle(INK, 1).fillEllipse(x + r * 0.32, y - r * 0.12, r * 1.2, r * 0.62).fillCircle(x + r * 1.28, y + r * 0.2, r * 0.17);
  g.fillStyle(0xffffff, 1).fillCircle(x + r * 0.45, y - r * 0.12, r * 0.23);
  g.fillStyle(INK, 1).fillCircle(x + r * 0.52, y - r * 0.12, r * 0.12);
}

function flower(g: G, x: number, y: number, color: number, ground: number): void {
  g.lineStyle(3, 0x5f8f35, 1).lineBetween(x, y, x, ground);
  g.fillStyle(INK, 1).fillCircle(x, y, 9.5);
  g.fillStyle(color, 1);
  for (let k = 0; k < 5; k++) g.fillCircle(x + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 4);
  g.fillStyle(PAL.mustard, 1).fillCircle(x, y, 3);
}

function pumpkin(g: G, x: number, y: number, r: number): void {
  g.lineStyle(4, 0x5f7a35, 1).lineBetween(x, y - r * 0.7, x + 3, y - r * 1.15);
  oval(g, x, y, r * 2.2, r * 1.7, PUMPKIN);
  g.lineStyle(1.5, shade(PUMPKIN, 0.65), 1).strokeEllipse(x, y, r * 1.1, r * 1.6).lineBetween(x, y - r * 0.8, x, y + r * 0.8);
}

function leaf(g: G, x: number, y: number, k: number): void {
  const color = LEAVES[k % LEAVES.length];
  const d = k % 2 ? 9 : -9;
  fillOutlined(g, [[x - d, y + 3], [x, y - 5], [x + d, y - 2], [x, y + 5]], color, 1.5);
}

// ---- spring ----

function bikesCar(g: G): void {
  bicycle(g, 100, 40, 0.85, PAL.coral);
  below(g, 52, () => {
    roofRack(g);
    car(g, PAL.teal);
  });
}

function flowerPickup(g: G): void {
  const colors = [0xf7b9cc, 0xffffff, 0xf6d55c, 0xb79ae0, 0xe2674a];
  for (let i = 0; i < 9; i++) flower(g, 20 + i * 11, 14 + ((i * 7) % 4) * 7, colors[i % colors.length], 64);
  below(g, 22, () => pickup(g, 0x9fca5a));
}

function cyclist(g: G): void {
  // tail and body behind the bike, then the legs, arms and head
  oval(g, 30, 64, 40, 18, shade(FUR, 0.8));
  g.fillStyle(INK, 1).fillRect(18, 57, 5, 14).fillRect(30, 55, 5, 18);
  bicycle(g, 68, 108, 0.95, PAL.coral);
  fillOutlined(g, [[48, 74], [54, 46], [74, 42], [80, 54], [70, 76]], PAL.teal);
  g.lineStyle(9, INK, 1).lineBetween(60, 74, 76, 90).lineBetween(76, 90, 67, 106);
  g.lineStyle(5, FUR, 1).lineBetween(60, 74, 76, 90).lineBetween(76, 90, 67, 106);
  g.lineStyle(9, INK, 1).lineBetween(70, 54, 80, 68);
  g.lineStyle(5, FUR, 1).lineBetween(70, 54, 80, 68);
  raccoonHead(g, 72, 32, 15);
  // helmet
  g.fillStyle(PAL.mustard, 1).slice(71, 26, 17, Math.PI, 0, false).fillPath();
  g.lineStyle(2.5, INK, 1).beginPath().arc(71, 26, 17, Math.PI, 0).closePath().strokePath();
  // basket with flowers on the handlebar
  flower(g, 92, 58, 0xf7b9cc, 70);
  flower(g, 104, 56, 0xf6d55c, 70);
  fillOutlined(g, [[84, 66], [112, 66], [108, 84], [88, 84]], 0xc99a5a, 2);
}

// ---- summer ----

function surfCar(g: G): void {
  below(g, 22, () => {
    roofRack(g);
    car(g, PAL.coral);
  });
  // the board lies on the rack, its fin up
  fillOutlined(g, [[28, 14], [22, 2], [42, 12]], PAL.teal, 2);
  oval(g, 108, 17, 200, 17, 0xfff6e6);
  g.fillStyle(PAL.teal, 1).fillEllipse(108, 17, 168, 5);
  g.fillStyle(PAL.mustard, 1).fillRect(150, 11, 8, 12);
}

function iceCreamVan(g: G): void {
  const cream = 0xfff6e6;
  const pink = 0xf4a6c0;
  // a giant cone on the roof
  fillOutlined(g, [[66, 34], [102, 34], [84, 66]], 0xdca45a);
  g.lineStyle(1.5, shade(0xdca45a, 0.65), 1).lineBetween(74, 35, 90, 54).lineBetween(94, 35, 78, 54);
  disc(g, 74, 27, 12, pink);
  disc(g, 94, 27, 12, 0xbfe3d4);
  disc(g, 84, 15, 12, cream);
  g.fillStyle(PAL.coral, 1).fillCircle(84, 4, 3.5);
  fillOutlined(g, [[8, 146], [8, 64], [16, 56], [172, 56], [206, 98], [232, 106], [232, 146]], cream);
  g.fillStyle(pink, 1).fillRect(10, 126, 220, 18);
  fillOutlined(g, [[164, 66], [170, 66], [194, 98], [164, 98]], PAL.glass, 2);
  // the hatch under a striped awning
  fillOutlined(g, [[34, 78], [134, 78], [134, 114], [34, 114]], PAL.glass, 2);
  raccoonHead(g, 80, 100, 12);
  fillOutlined(g, [[28, 114], [140, 114], [140, 120], [28, 120]], 0xffffff, 2);
  for (let i = 0; i < 7; i++) fillOutlined(g, [[30 + i * 15.4, 66], [45.4 + i * 15.4, 66], [45.4 + i * 15.4, 82], [30 + i * 15.4, 82]], i % 2 ? 0xffffff : PAL.coral, 2);
  g.fillStyle(LAMP, 1).fillCircle(225, 114, 6);
  wheel(g, 54, 148);
  wheel(g, 184, 148);
}

function beachCar(g: G): void {
  // a convertible with a swim ring on the back seat and a raccoon in sunglasses
  g.lineStyle(17, INK, 1).strokeCircle(56, 40, 20);
  g.lineStyle(12, 0xffffff, 1).strokeCircle(56, 40, 20);
  g.lineStyle(12, PAL.coral, 1);
  for (let k = 0; k < 4; k++) g.beginPath().arc(56, 40, 20, k * 1.571, k * 1.571 + 0.78).strokePath();
  fillOutlined(g, [[96, 66], [98, 46], [122, 46], [126, 66]], PAL.mustard);
  raccoonHead(g, 110, 30, 16);
  g.lineStyle(3, 0x111111, 1).lineBetween(98, 27, 126, 27);
  g.fillStyle(0x111111, 1).fillRoundedRect(110, 24, 16, 10, 4);
  below(g, 16, () => {
    fillOutlined(g, [[142, 40], [136, 16], [141, 14], [156, 42]], PAL.glass, 2);
    fillOutlined(g, [[8, 70], [8, 44], [24, 38], [160, 40], [206, 46], [214, 70]], 0x4fb4c8);
    g.fillStyle(shade(0x4fb4c8, 0.8), 1).fillRect(10, 58, 202, 10);
    g.lineStyle(2, INK, 1).lineBetween(88, 42, 88, 66).lineBetween(138, 42, 138, 66);
    g.fillStyle(LAMP, 1).fillCircle(206, 53, 6);
    wheel(g, 52, 72);
    wheel(g, 170, 72);
  });
}

// ---- autumn ----

function pumpkinTractor(g: G): void {
  // trailer
  for (const [x, y, r] of [[36, 46, 15], [66, 42, 17], [98, 46, 15], [52, 28, 13], [82, 26, 14]]) pumpkin(g, x, y, r);
  fillOutlined(g, [[10, 54], [124, 54], [118, 90], [16, 90]], PAL.wood);
  g.lineStyle(2, PAL.woodDark, 1).lineBetween(12, 66, 122, 66).lineBetween(14, 78, 120, 78);
  g.lineStyle(5, INK, 1).lineBetween(118, 86, 172, 86); // drawbar
  wheel(g, 42, 98, 17);
  wheel(g, 94, 98, 17);
  // tractor: cabin with the farmer, hood, exhaust, a big wheel at the back
  const red = 0xc4432f;
  g.lineStyle(7, INK, 1).lineBetween(264, 48, 264, 22);
  fillOutlined(g, [[164, 92], [164, 18], [224, 18], [230, 54], [230, 92]], PAL.glass);
  raccoonHead(g, 196, 46, 14);
  oval(g, 196, 34, 42, 8, PAL.mustard);
  fillOutlined(g, [[182, 34], [185, 24], [207, 24], [210, 34]], PAL.mustard, 2);
  fillOutlined(g, [[158, 20], [160, 10], [228, 10], [232, 20]], red);
  fillOutlined(g, [[164, 66], [228, 66], [230, 48], [296, 52], [302, 92], [164, 92]], red);
  g.lineStyle(2, INK, 1).lineBetween(270, 60, 292, 61).lineBetween(270, 68, 293, 69).lineBetween(270, 76, 294, 77);
  g.fillStyle(LAMP, 1).fillCircle(297, 58, 5);
  wheel(g, 184, 86, 30);
  g.fillStyle(PAL.mustard, 1).fillCircle(184, 86, 12);
  wheel(g, 278, 98, 17);
}

function applePickup(g: G): void {
  const apples = [[24, 26], [42, 22], [60, 26], [78, 22], [96, 26], [33, 13], [51, 9], [69, 12], [87, 13]];
  apples.forEach(([x, y], i) => {
    disc(g, x, y + 4, 10, i % 3 === 1 ? 0x9fbf45 : 0xd1432f);
    g.lineStyle(2.5, PAL.woodDark, 1).lineBetween(x, y - 4, x + 2, y - 9);
  });
  below(g, 22, () => {
    fillOutlined(g, [[12, 14], [112, 14], [112, 42], [12, 42]], PAL.wood, 2.5); // crate
    g.lineStyle(2, PAL.woodDark, 1).lineBetween(14, 23, 110, 23).lineBetween(14, 32, 110, 32).lineBetween(62, 15, 62, 41);
    pickup(g, PAL.mustard);
  });
}

function leafyCar(g: G): void {
  below(g, 14, () => car(g, 0x7d8f6a));
  for (let i = 0; i < 11; i++) leaf(g, 66 + i * 7.4, 25 - (i % 3) * 6, i);
  for (const [i, [x, y]] of [[20, 57], [34, 52], [184, 55], [198, 58], [44, 46], [6, 38], [16, 22], [34, 12]].entries()) leaf(g, x, y, i);
}

// ---- winter ----

function snowyCar(paint: number): (g: G) => void {
  return (g) =>
    below(g, 8, () => {
      car(g, paint);
      snowRoof(g, 62, 142, 13);
      snowCap(g, 188, 43, 34);
      snowCap(g, 20, 43, 24);
    });
}

function treeCar(g: G): void {
  // the Christmas tree lies on the roof, its top hanging out at the back
  fillOutlined(g, [[176, 22], [196, 22], [196, 30], [176, 30]], PAL.woodDark, 2);
  for (const [x, w, h] of [[20, 58, 13], [62, 62, 18], [108, 70, 23]]) {
    fillOutlined(g, [[x, 26], [x + w, 26 - h], [x + w - 8, 26], [x + w, 26 + h]], PINE, 2.5);
  }
  g.lineStyle(3, 0xffffff, 1).lineBetween(46, 21, 70, 14).lineBetween(90, 18, 116, 9).lineBetween(136, 18, 168, 6);
  for (const [i, [x, y]] of [[58, 30], [84, 24], [102, 34], [128, 26], [150, 36], [162, 20]].entries()) disc(g, x, y, 4.5, [PAL.coral, PAL.mustard, 0x6fa8dc][i % 3], 1.5);
  below(g, 34, () => {
    car(g, 0xb8433a);
    g.lineStyle(3, INK, 1).lineBetween(80, 14, 80, -20).lineBetween(130, 14, 130, -24);
    snowCap(g, 188, 43, 34);
  });
}

function skiCar(g: G): void {
  below(g, 24, () => {
    roofRack(g);
    car(g, 0x5f86b8);
    snowCap(g, 188, 43, 34);
    snowCap(g, 20, 43, 24);
  });
  // two pairs of skis with turned up tips
  for (const [dy, color] of [[0, PAL.coral], [9, PAL.mustard]]) {
    const tip = [[34, 13 + dy], [186, 13 + dy], [200, 5 + dy], [204, 9 + dy], [189, 19 + dy], [34, 19 + dy]];
    fillOutlined(g, tip, color, 2);
  }
}

function snowPlough(g: G): void {
  const orange = 0xf08a2c;
  // a heap of grit in the bed, the cabin with a beacon, the blade pushing snow
  oval(g, 70, 46, 110, 44, 0xb9a68c);
  fillOutlined(g, [[8, 94], [8, 46], [134, 46], [134, 94]], orange);
  g.fillStyle(INK, 1);
  for (let i = 0; i < 5; i++) g.fillPoints([[14 + i * 24, 66], [26 + i * 24, 66], [34 + i * 24, 54], [22 + i * 24, 54]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
  fillOutlined(g, [[134, 94], [134, 18], [188, 18], [204, 54], [226, 60], [226, 94]], orange);
  fillOutlined(g, [[146, 28], [181, 28], [193, 54], [146, 54]], PAL.glass, 2);
  raccoonHead(g, 164, 44, 11);
  fillOutlined(g, [[152, 18], [154, 7], [168, 7], [170, 18]], PAL.mustard, 2);
  snowCap(g, 181, 18, 18);
  g.fillStyle(LAMP, 1).fillCircle(219, 68, 6);
  wheel(g, 44, 98, 20);
  wheel(g, 94, 98, 20);
  wheel(g, 192, 98, 20);
  g.lineStyle(6, INK, 1).lineBetween(222, 88, 246, 88);
  g.fillStyle(0xffffff, 1).fillCircle(268, 106, 13).fillCircle(280, 98, 9).fillCircle(262, 92, 8);
  g.lineStyle(2, 0x9bb2c4, 1).strokeCircle(268, 106, 12).strokeCircle(280, 98, 8);
  fillOutlined(g, [[244, 60], [256, 58], [252, 84], [264, 116], [250, 116], [240, 88]], 0xb4bec6);
}

// ---- buses ----

/** Bus texture size; the door is at BUS_DOOR_DX from the center (bus drawn facing right). */
export const BUS_W = 340;
export const BUS_H = 140;
export const BUS_DOOR_DX = 74;

function schoolBus(g: G): void {
  // yellow school bus driving to the right: long body, a short hood in front, a row of windows, the door
  fillOutlined(g, [[10, 112], [10, 26], [22, 12], [252, 12], [264, 26], [264, 52], [318, 60], [332, 74], [332, 112]], PAL.mustard);
  g.fillStyle(shade(PAL.mustard, 0.8), 1).fillRect(12, 96, 318, 14);
  g.fillStyle(INK, 1).fillRect(12, 72, 250, 5).fillRect(264, 82, 66, 4); // black side stripes
  for (let i = 0; i < 5; i++) fillOutlined(g, [[24 + i * 40, 24], [56 + i * 40, 24], [56 + i * 40, 58], [24 + i * 40, 58]], PAL.glass, 2);
  fillOutlined(g, [[230, 24], [256, 24], [256, 96], [230, 96]], shade(PAL.glass, 0.9), 2); // door
  g.lineStyle(2, INK, 1).lineBetween(243, 26, 243, 94);
  fillOutlined(g, [[266, 30], [282, 52], [266, 52]], PAL.glass, 2); // windshield
  g.fillStyle(0xfff3b0, 1).fillCircle(326, 90, 6); // headlight
  g.fillStyle(PAL.coral, 1).fillCircle(16, 40, 5); // stop light
  for (const x of [72, 276]) {
    g.fillStyle(INK, 1).fillCircle(x, 114, 20);
    g.fillStyle(0xd9d9d9, 1).fillCircle(x, 114, 9);
  }
}

function snowySchoolBus(g: G): void {
  schoolBus(g);
  snowRoof(g, 14, 262, 11);
  snowCap(g, 296, 57, 46);
  // a string of lights under the windows
  [PAL.coral, 0x6fa8dc, 0x9fca5a, PAL.coral, 0x6fa8dc, 0x9fca5a, PAL.coral].forEach((color, i) => disc(g, 24 + i * 31, 66 + (i % 2) * 4, 4.5, color, 1.5));
}

/** A city bus: no hood, a big windshield, the same door as the school bus. */
function cityBus(g: G): void {
  const paint = 0xd8503f;
  fillOutlined(g, [[10, 112], [10, 22], [20, 10], [312, 10], [326, 24], [332, 70], [332, 112]], 0xfff6e6);
  g.fillStyle(paint, 1).fillRect(12, 70, 318, 40);
  g.fillStyle(shade(paint, 0.8), 1).fillRect(12, 98, 318, 12);
  g.lineStyle(3, INK, 1).lineBetween(11, 70, 331, 70);
  for (let i = 0; i < 3; i++) fillOutlined(g, [[22 + i * 48, 22], [66 + i * 48, 22], [66 + i * 48, 60], [22 + i * 48, 60]], PAL.glass, 2);
  for (const x of [172, 230]) {
    const w = x === 230 ? 26 : 40;
    fillOutlined(g, [[x, 24], [x + w, 24], [x + w, 104], [x, 104]], shade(PAL.glass, 0.9), 2); // doors
    g.lineStyle(2, INK, 1).lineBetween(x + w / 2, 26, x + w / 2, 102);
  }
  fillOutlined(g, [[264, 22], [290, 22], [290, 60], [264, 60]], PAL.glass, 2);
  fillOutlined(g, [[300, 22], [315, 22], [325, 64], [300, 64]], PAL.glass, 2); // windshield
  fillOutlined(g, [[60, 10], [66, 2], [150, 2], [156, 10]], 0xd8dcd6, 2); // air conditioning on the roof
  g.fillStyle(LAMP, 1).fillCircle(325, 86, 6);
  for (const x of [72, 288]) wheel(g, x, 114, 20);
}

const BUSES: Record<BusKind, (g: G) => void> = { school: schoolBus, schoolSnowy: snowySchoolBus, city: cityBus };

// ---- the list ----

const PAINTS = { Mustard: PAL.mustard, Teal: PAL.teal, Coral: PAL.coral, Violet: 0x8f86b8, White: 0xf2efe6 } as const;
type Paint = keyof typeof PAINTS;
type SpecialVehicle =
  | 'cyclist' | 'bikesCar' | 'flowerPickup'
  | 'surfCar' | 'iceCreamVan' | 'beachCar'
  | 'pumpkinTractor' | 'applePickup' | 'leafyCar'
  | 'treeCar' | 'skiCar' | 'snowPlough';
export type Vehicle = `car${Paint}` | `snowyCar${Paint}` | SpecialVehicle;

const SPECIAL: Record<SpecialVehicle, VehicleSpec> = {
  cyclist: { w: 124, h: 128, slow: true, draw: cyclist },
  bikesCar: { w: 222, h: CAR_H + 52, draw: bikesCar },
  flowerPickup: { w: 222, h: CAR_H + 22, draw: flowerPickup },
  surfCar: { w: 222, h: CAR_H + 22, draw: surfCar },
  iceCreamVan: { w: 240, h: 168, slow: true, draw: iceCreamVan },
  beachCar: { w: 222, h: CAR_H + 16, draw: beachCar },
  pumpkinTractor: { w: 308, h: 118, slow: true, draw: pumpkinTractor },
  applePickup: { w: 222, h: CAR_H + 22, draw: applePickup },
  leafyCar: { w: 222, h: CAR_H + 14, draw: leafyCar },
  treeCar: { w: 222, h: CAR_H + 34, draw: treeCar },
  skiCar: { w: 222, h: CAR_H + 24, draw: skiCar },
  snowPlough: { w: 292, h: 120, slow: true, draw: snowPlough },
};

const paints = Object.keys(PAINTS) as Paint[];
const PLAIN_CARS = paints.map((p): Vehicle => `car${p}`);
const SNOWY_CARS = paints.map((p): Vehicle => `snowyCar${p}`);

export const VEHICLES = {
  ...SPECIAL,
  ...Object.fromEntries(paints.map((p) => [`car${p}`, { w: 222, h: CAR_H, draw: (g: G) => car(g, PAINTS[p]) }])),
  ...Object.fromEntries(paints.map((p) => [`snowyCar${p}`, { w: 222, h: CAR_H + 8, draw: snowyCar(PAINTS[p]) }])),
} as Record<Vehicle, VehicleSpec>;

/** Every second vehicle or so belongs to the season. */
const SEASON_VEHICLES: Record<Season, Vehicle[]> = {
  spring: [...PLAIN_CARS, 'cyclist', 'cyclist', 'bikesCar', 'bikesCar', 'flowerPickup', 'flowerPickup'],
  summer: [...PLAIN_CARS, 'surfCar', 'surfCar', 'iceCreamVan', 'iceCreamVan', 'beachCar', 'beachCar'],
  autumn: [...PLAIN_CARS, 'pumpkinTractor', 'pumpkinTractor', 'applePickup', 'applePickup', 'leafyCar', 'leafyCar'],
  winter: [...SNOWY_CARS, 'treeCar', 'treeCar', 'skiCar', 'skiCar', 'snowPlough', 'snowPlough'],
};

/** What drives in each lane in a season. */
export function seasonTraffic(season: Season): Record<Lane, Vehicle[]> {
  const all = SEASON_VEHICLES[season];
  return { far: all, near: all.filter((v) => !VEHICLES[v].slow) };
}

export const vehicleTexture = (vehicle: Vehicle) => `vehicle-${vehicle}`;

/** Vertical origin that puts the wheels of a vehicle in its lane. */
export const vehicleOriginY = (vehicle: Vehicle) => 1 - WHEEL_BASE / VEHICLES[vehicle].h;

/** Call once from the boot scene. */
export function createVehicleTextures(scene: Phaser.Scene): void {
  for (const [name, spec] of Object.entries(VEHICLES)) bake(scene, vehicleTexture(name as Vehicle), spec.w, spec.h, (g) => spec.draw(g));
  for (const [kind, draw] of Object.entries(BUSES)) bake(scene, TEX.bus(kind as BusKind), BUS_W, BUS_H, draw);
}
