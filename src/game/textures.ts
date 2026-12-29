import Phaser from 'phaser';
import { TOUCH_ACTION_SIZE, TOUCH_BUTTON_SIZE, type ClothesType } from '../config';
import { PAL, shade } from '../scene/palette';
import { drawClothesArt } from '../art/clothes';
import { drawFriendAnimal, FRIEND_ANIMALS, type FriendAnimal } from './animals';
import { drawRaccoon, HELPER_SPEC, KID_SPECS, RACCOON_H, RACCOON_W, RACCOONS } from './raccoons';

const BIG_SCALE = 1.35;
const HELPER_SCALE = 0.72;
export const KID_SCALE = 0.6;

type G = Phaser.GameObjects.Graphics;

export const TEX = {
  clothes: (type: ClothesType, dirty = false) => `clothes-${type}${dirty ? '-dirty' : ''}`,
  clothesIced: (type: ClothesType) => `clothes-${type}-iced`,
  raccoon: (index: number) => `raccoon-${index}`,
  raccoonWinter: (index: number) => `raccoon-winter-${index}`,
  friend: (kind: FriendAnimal) => `friend-${kind}`,
  raccoonBig: (index: number) => `raccoon-big-${index}`, // menu
  helper: 'helper',
  helperWinter: 'helper-winter',
  kid: (index: number) => `kid-${index}`,
  bus: 'school-bus',
  basketDirty: 'basket-dirty',
  basketClean: 'basket-clean',
  crate: 'crate',
  shadow: 'shadow',
  padArrow: 'pad-arrow',
  padAction: 'pad-action',
  padRing: 'pad-ring',
  car: (variant: number) => `car-${variant}`,
  ball: 'ball',
  birdUp: 'bird-up',
  birdDown: 'bird-down',
  puddle: 'puddle',
  drop: 'drop',
  badge: 'count-badge',
  dropping: 'bird-dropping',
} as const;

/** Paint colors of the street traffic (one car texture each). */
export const CAR_PAINTS = [PAL.mustard, PAL.teal, PAL.coral, 0x8f86b8, 0xf2efe6] as const;

/** Tint applied to clean clothes while they are wet. */
export const WET_TINT = 0x8db4d6;
/** Tint of clothes black with exhaust fumes. */
export const SOOT_TINT = 0x3a3a3a;
/** Tint of frozen raccoons. */
export const ICE_TINT = 0x9fe4ff;

const INK = PAL.outline;
export const CLOTHES_COLORS: Record<ClothesType, number> = {
  socks: PAL.coral,
  shirt: PAL.teal,
  pants: PAL.mustard,
};

const TEXTURE_RESOLUTION = 2; // textures stay sharp when the game camera zooms in

/** Draws a texture once, `w` x `h` in game px. */
export function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.setScale(TEXTURE_RESOLUTION).generateTexture(key, Math.ceil(w * TEXTURE_RESOLUTION), Math.ceil(h * TEXTURE_RESOLUTION));
  g.destroy();
  // more pixels, same size: everything using the texture still sees it as w x h
  const frame = scene.textures.getFrame(key)!;
  frame.source.resolution = TEXTURE_RESOLUTION;
  const { sourceSize } = (frame as unknown as { data: { sourceSize: { w: number; h: number } } }).data;
  Object.assign(sourceSize, { w: Math.ceil(w), h: Math.ceil(h) });
  Object.assign(frame, { width: Math.ceil(w), height: Math.ceil(h), halfWidth: w / 2, halfHeight: h / 2, centerX: w / 2, centerY: h / 2 });
}

export function fillOutlined(g: G, pts: number[][], fill: number, lw = 3): void {
  const v = pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));
  g.fillStyle(fill, 1).fillPoints(v, true);
  g.lineStyle(lw, INK, 1).strokePoints(v, true);
}

// ---- clothes (hanging point = top center of the texture); drawn like the illustrations (art/clothes) ----

const CLOTHES_SIZE: Record<ClothesType, { w: number; h: number }> = {
  socks: { w: 54, h: 54 },
  shirt: { w: 64, h: 62 },
  pants: { w: 54, h: 72 },
};
const CLOTHES_LINE = 2.5; // outline width in the game textures

function drawClothesTexture(g: G, type: ClothesType, color: number, dirty: boolean): void {
  const { w, h } = CLOTHES_SIZE[type];
  drawClothesArt(g, type, { x: w / 2, y: h / 2, sx: (w - 4) / 100, sy: (h - 4) / 100, line: CLOTHES_LINE }, { color, dirty });
}

/** Frozen stiff: pale with frost, icicles along the bottom. */
function drawIcedClothes(g: G, type: ClothesType): void {
  const { w, h } = CLOTHES_SIZE[type];
  const { r, g: green, b } = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.IntegerToColor(CLOTHES_COLORS[type]), Phaser.Display.Color.IntegerToColor(0xd4f1ff), 100, 68);
  drawClothesTexture(g, type, Phaser.Display.Color.GetColor(r, green, b), false);
  for (const [k, len] of [[0.24, 15], [0.4, 10], [0.62, 17], [0.78, 11]]) {
    const x = w * k;
    g.fillStyle(0xf2fbff, 1).fillTriangle(x - 5, h - 18, x + 5, h - 18, x, h - 18 + len);
    g.lineStyle(1.5, 0x4f9ad0, 1).strokeTriangle(x - 5, h - 18, x + 5, h - 18, x, h - 18 + len);
  }
}

/**
 * Draws a piece of clothing centered at (x, y), `scale` times its game size, at an angle (vector, so it
 * stays sharp; the outline keeps a fixed width). Used by the illustrations.
 */
export function drawClothesAt(g: G, type: ClothesType, x: number, y: number, scale: number, angle = 0, wet = false): void {
  const { w, h } = CLOTHES_SIZE[type];
  drawClothesArt(g, type, { x, y, sx: (w * scale) / 100, sy: (h * scale) / 100, angle, line: 5 }, { color: CLOTHES_COLORS[type], wet });
}

// ---- stations ----

/** Tag on the front of a basket: dirty laundry, washed laundry, or (co-op) ready laundry. */
export type BasketKind = 'dirty' | 'clean' | 'ready';

/** Five-pointed mustard star (= "hand in here for points"). */
export function drawStar(g: G, cx: number, cy: number, r: number, inner: number): void {
  const star: number[][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? inner : r;
    star.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]);
  }
  fillOutlined(g, star, PAL.mustard, 2);
}

/** Small tag on the front of a basket: mud blots for dirty laundry, water drops for washed (wet) laundry. */
function drawBasketTag(g: G, cx: number, cy: number, kind: BasketKind): void {
  g.fillStyle(0xfbf3dc, 1).fillRoundedRect(cx - 21, cy - 15, 42, 30, 7);
  g.lineStyle(3, INK, 1).strokeRoundedRect(cx - 21, cy - 15, 42, 30, 7);
  if (kind === 'ready') {
    drawStar(g, cx, cy + 1, 12, 5);
  } else if (kind === 'dirty') {
    g.fillStyle(0x7a5a3a, 1).fillCircle(cx - 8, cy - 2, 6).fillCircle(cx + 7, cy + 3, 7).fillCircle(cx + 9, cy - 7, 3).fillCircle(cx - 4, cy + 8, 3);
  } else {
    for (const dx of [-8, 8]) {
      g.fillStyle(0x4f9ad0, 1).fillCircle(cx + dx, cy + 4, 6).fillTriangle(cx + dx - 5.5, cy + 2, cx + dx + 5.5, cy + 2, cx + dx, cy - 10);
      g.fillStyle(0xffffff, 0.8).fillCircle(cx + dx - 2, cy + 3, 1.8);
    }
  }
}

export function drawBasket(g: G, wicker: number, kind: BasketKind): void {
  const w = 110;
  fillOutlined(g, [[6, 26], [w - 6, 26], [w - 16, 74], [16, 74]], wicker);
  g.lineStyle(2, shade(wicker, 0.6), 1);
  for (let y = 36; y < 72; y += 9) g.lineBetween(10 + (y - 26) * 0.2, y, w - 10 - (y - 26) * 0.2, y);
  for (let x = 24; x < w - 16; x += 14) g.lineBetween(x, 28, x + (x - w / 2) * -0.12, 72);
  // rim (opening)
  g.fillStyle(shade(wicker, 0.45), 1).fillEllipse(w / 2, 26, w - 6, 22);
  g.lineStyle(4, INK, 1).strokeEllipse(w / 2, 26, w - 6, 22);
  drawBasketTag(g, w / 2, 54, kind);
}

function drawCrate(g: G): void {
  const wood = PAL.wood;
  fillOutlined(g, [[6, 22], [94, 22], [94, 74], [6, 74]], wood);
  fillOutlined(g, [[6, 22], [24, 6], [112, 6], [94, 22]], shade(wood, 1.25)); // top
  fillOutlined(g, [[94, 22], [112, 6], [112, 58], [94, 74]], shade(wood, 0.7)); // side
  g.lineStyle(3, PAL.woodDark, 1).lineBetween(8, 40, 92, 40).lineBetween(8, 57, 92, 57);
  drawStar(g, 50, 48, 15, 7); // "hand in here for points"
}

// ---- touch pad (white base; the ring is tinted with the player's color) ----

function drawPadButton(g: G, size: number): void {
  const c = size / 2;
  g.fillStyle(INK, 0.35).fillCircle(c, c + 4, c - 4);
  g.fillStyle(0xfbf3dc, 1).fillCircle(c, c, c - 6);
  g.lineStyle(5, INK, 1).strokeCircle(c, c, c - 6);
}

function drawPadArrow(g: G, size: number): void {
  drawPadButton(g, size);
  const c = size / 2;
  // arrow pointing up (rotated in code for the other directions)
  fillOutlined(g, [[c, c - 26], [c + 22, c - 2], [c + 9, c - 2], [c + 9, c + 22], [c - 9, c + 22], [c - 9, c - 2], [c - 22, c - 2]], INK, 2);
}

function drawPadAction(g: G, size: number): void {
  drawPadButton(g, size);
  const c = size / 2;
  // a big clothespin: the action is "take / hang"
  fillOutlined(g, [[c - 16, c - 40], [c - 2, c - 40], [c - 2, c + 40], [c - 16, c + 40]], PAL.coral);
  fillOutlined(g, [[c + 2, c - 40], [c + 16, c - 40], [c + 16, c + 40], [c + 2, c + 40]], shade(PAL.coral, 0.72));
  fillOutlined(g, [[c - 20, c - 6], [c + 20, c - 6], [c + 20, c + 6], [c - 20, c + 6]], PAL.wire); // spring
}

function drawPadRing(g: G, size: number): void {
  g.lineStyle(10, 0xffffff, 1).strokeCircle(size / 2, size / 2, size / 2 - 7);
}

// ---- obstacles ----

function drawCar(g: G, paint: number): void {
  // cartoon car driving to the right: body, cabin, windows, wheels
  fillOutlined(g, [[8, 70], [8, 46], [30, 40], [62, 14], [140, 14], [170, 40], [210, 46], [214, 70]], paint);
  g.fillStyle(shade(paint, 0.8), 1).fillRect(10, 58, 202, 10);
  fillOutlined(g, [[70, 22], [102, 22], [102, 40], [52, 40]], PAL.glass, 2);
  fillOutlined(g, [[110, 22], [136, 22], [158, 40], [110, 40]], PAL.glass, 2);
  g.fillStyle(0xfff3b0, 1).fillCircle(206, 52, 6); // headlight
  for (const x of [52, 170]) {
    g.fillStyle(INK, 1).fillCircle(x, 72, 18);
    g.fillStyle(0xd9d9d9, 1).fillCircle(x, 72, 8);
  }
}

/** Bus texture size; the door is at BUS_DOOR_DX from the center (bus drawn facing right). */
export const BUS_W = 340;
export const BUS_H = 140;
export const BUS_DOOR_DX = 74;

function drawBus(g: G): void {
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

function drawBall(g: G): void {
  g.fillStyle(0xffffff, 1).fillCircle(20, 20, 17);
  g.fillStyle(PAL.coral, 1).slice(20, 20, 17, -0.6, 0.9, false).fillPath();
  g.fillStyle(PAL.teal, 1).slice(20, 20, 17, 2.4, 3.9, false).fillPath();
  g.lineStyle(3, INK, 1).strokeCircle(20, 20, 17);
}

function drawBird(g: G, wingsUp: boolean): void {
  // small dark bird flying to the right
  const wing = wingsUp ? [[22, 22], [8, 2], [34, 18]] : [[22, 24], [10, 42], [34, 26]];
  fillOutlined(g, [[6, 26], [22, 18], [44, 18], [56, 24], [44, 32], [20, 32]], 0x4a4f5c, 2);
  fillOutlined(g, wing, 0x353946, 2);
  fillOutlined(g, [[54, 22], [62, 25], [54, 27]], PAL.mustard, 1); // beak
  g.fillStyle(0xffffff, 1).fillCircle(48, 22, 2.5);
}

export function createGameTextures(scene: Phaser.Scene): void {
  for (const type of Object.keys(CLOTHES_SIZE) as ClothesType[]) {
    const { w, h } = CLOTHES_SIZE[type];
    bake(scene, TEX.clothes(type), w, h, (g) => drawClothesTexture(g, type, CLOTHES_COLORS[type], false));
    bake(scene, TEX.clothesIced(type), w, h, (g) => drawIcedClothes(g, type));
    bake(scene, TEX.clothes(type, true), w, h, (g) => drawClothesTexture(g, type, shade(CLOTHES_COLORS[type], 0.8), true));
  }
  RACCOONS.forEach((spec, i) => {
    bake(scene, TEX.raccoon(i), RACCOON_W, RACCOON_H, (g) => drawRaccoon(g, spec, 1));
    bake(scene, TEX.raccoonWinter(i), RACCOON_W, RACCOON_H, (g) => drawRaccoon(g, { ...spec, outfit: 'jacket' }, 1));
    bake(scene, TEX.raccoonBig(i), RACCOON_W * BIG_SCALE, RACCOON_H * BIG_SCALE, (g) => drawRaccoon(g, spec, BIG_SCALE));
  });
  FRIEND_ANIMALS.forEach((kind) => bake(scene, TEX.friend(kind), RACCOON_W, RACCOON_H, (g) => drawFriendAnimal(g, kind, 1)));
  bake(scene, TEX.helper, RACCOON_W * HELPER_SCALE, RACCOON_H * HELPER_SCALE, (g) => drawRaccoon(g, HELPER_SPEC, HELPER_SCALE));
  bake(scene, TEX.helperWinter, RACCOON_W * HELPER_SCALE, RACCOON_H * HELPER_SCALE, (g) => drawRaccoon(g, { ...HELPER_SPEC, outfit: 'jacket', outfitColor: 0xdfe6ea }, HELPER_SCALE));
  bake(scene, TEX.basketDirty, 110, 80, (g) => drawBasket(g, 0xa07850, 'dirty'));
  bake(scene, TEX.basketClean, 110, 80, (g) => drawBasket(g, 0xe8cf8a, 'clean'));
  bake(scene, TEX.crate, 116, 80, drawCrate);
  bake(scene, TEX.padArrow, TOUCH_BUTTON_SIZE, TOUCH_BUTTON_SIZE, (g) => drawPadArrow(g, TOUCH_BUTTON_SIZE));
  bake(scene, TEX.padAction, TOUCH_ACTION_SIZE, TOUCH_ACTION_SIZE, (g) => drawPadAction(g, TOUCH_ACTION_SIZE));
  bake(scene, TEX.padRing, TOUCH_ACTION_SIZE + 20, TOUCH_ACTION_SIZE + 20, (g) => drawPadRing(g, TOUCH_ACTION_SIZE + 20));
  CAR_PAINTS.forEach((paint, i) => bake(scene, TEX.car(i), 222, 92, (g) => drawCar(g, paint)));
  bake(scene, TEX.ball, 40, 40, drawBall);
  bake(scene, TEX.bus, BUS_W, BUS_H, drawBus);
  KID_SPECS.forEach((spec, i) => bake(scene, TEX.kid(i), RACCOON_W * KID_SCALE, RACCOON_H * KID_SCALE, (g) => drawRaccoon(g, spec, KID_SCALE)));
  bake(scene, TEX.birdUp, 64, 46, (g) => drawBird(g, true));
  bake(scene, TEX.birdDown, 64, 46, (g) => drawBird(g, false));
  bake(scene, TEX.puddle, 270, 44, (g) => {
    // wide enough to show on both sides of a touch pad's action button
    g.fillStyle(0x6f9fc0, 0.85).fillEllipse(135, 22, 266, 38);
    g.fillStyle(0xbfe0f0, 0.7).fillEllipse(100, 16, 110, 10);
    g.fillStyle(0xbfe0f0, 0.5).fillEllipse(190, 27, 50, 7);
  });
  bake(scene, TEX.dropping, 24, 28, (g) => {
    // a white blob with a grey outline, falling from the bird
    g.fillStyle(0x9a9a92, 1).fillCircle(12, 17, 10).fillTriangle(4, 14, 20, 14, 12, 1);
    g.fillStyle(0xfbfbf4, 1).fillCircle(12, 17, 8).fillTriangle(6, 14, 18, 14, 12, 4);
    g.fillStyle(0xdedbd0, 1).fillCircle(14, 20, 3.5);
  });
  bake(scene, TEX.badge, 40, 40, (g) => {
    g.fillStyle(0xfbf3dc, 1).fillCircle(20, 20, 17);
    g.lineStyle(4, INK, 1).strokeCircle(20, 20, 17);
  });
  bake(scene, TEX.drop, 16, 16, (g) => g.fillStyle(0xffffff, 1).fillCircle(8, 8, 7));
  bake(scene, TEX.shadow, 60, 18, (g) => g.fillStyle(INK, 0.28).fillEllipse(30, 9, 58, 16));
}
