import Phaser from 'phaser';
import { RACCOON_PLACEHOLDER_COLORS, TOUCH_ACTION_SIZE, TOUCH_BUTTON_SIZE, type ClothesType } from '../config';
import { PAL, shade } from '../scene/palette';

type G = Phaser.GameObjects.Graphics;

export const TEX = {
  clothes: (type: ClothesType, dirty = false) => `clothes-${type}${dirty ? '-dirty' : ''}`,
  raccoon: (index: number) => `raccoon-${index}`,
  helper: 'helper',
  basketDirty: 'basket-dirty',
  basketClean: 'basket-clean',
  crate: 'crate',
  shadow: 'shadow',
  padArrow: 'pad-arrow',
  padAction: 'pad-action',
  padRing: 'pad-ring',
  car: 'car',
  ball: 'ball',
  birdUp: 'bird-up',
  birdDown: 'bird-down',
  puddle: 'puddle',
  drop: 'drop',
} as const;

/** Tint applied to clean clothes while they are wet. */
export const WET_TINT = 0x8db4d6;

const INK = PAL.outline;
const CLOTHES_COLORS: Record<ClothesType, number> = {
  socks: PAL.coral,
  shirt: PAL.teal,
  pants: PAL.mustard,
};

function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function fillOutlined(g: G, pts: number[][], fill: number, lw = 3): void {
  const v = pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));
  g.fillStyle(fill, 1).fillPoints(v, true);
  g.lineStyle(lw, INK, 1).strokePoints(v, true);
}

function mud(g: G, spots: number[][]): void {
  g.fillStyle(0x6b4a2a, 0.85);
  for (const [x, y, r] of spots) g.fillCircle(x, y, r);
}

// ---- clothes (hanging point = top center of the texture) ----

function drawSocks(g: G, color: number, dirty: boolean): void {
  const sock = (ox: number, c: number) => {
    fillOutlined(g, [[ox, 4], [ox + 16, 4], [ox + 16, 34], [ox + 24, 40], [ox + 22, 50], [ox + 2, 50], [ox, 44]], c);
    g.fillStyle(0xffffff, 0.7).fillRect(ox + 2, 8, 12, 5); // cuff stripe
  };
  sock(4, color);
  sock(28, shade(color, 0.85));
  if (dirty) mud(g, [[12, 30, 5], [36, 42, 6], [20, 46, 3]]);
}

function drawShirt(g: G, color: number, dirty: boolean): void {
  fillOutlined(g, [[20, 4], [26, 10], [38, 10], [44, 4], [62, 16], [56, 28], [50, 24], [50, 58], [14, 58], [14, 24], [8, 28], [2, 16]], color);
  g.fillStyle(shade(color, 0.8), 1).fillRect(36, 26, 12, 30); // shaded right side
  g.lineStyle(3, INK, 1).strokeRect(14, 24, 36, 34);
  g.fillStyle(0xffffff, 0.6).fillRect(18, 30, 6, 6);
  if (dirty) mud(g, [[24, 44, 6], [42, 36, 5], [30, 52, 3]]);
}

function drawPants(g: G, color: number, dirty: boolean): void {
  fillOutlined(g, [[6, 4], [48, 4], [50, 68], [32, 68], [27, 26], [22, 68], [4, 68]], color);
  g.fillStyle(shade(color, 0.78), 1).fillPoints(
    [new Phaser.Math.Vector2(36, 10), new Phaser.Math.Vector2(46, 10), new Phaser.Math.Vector2(47, 64), new Phaser.Math.Vector2(36, 64)],
    true,
  );
  g.lineStyle(3, INK, 1).lineBetween(6, 12, 48, 12); // waistband
  if (dirty) mud(g, [[14, 50, 6], [40, 40, 5], [16, 26, 4]]);
}

const CLOTHES_DRAW: Record<ClothesType, { w: number; h: number; draw: (g: G, c: number, dirty: boolean) => void }> = {
  socks: { w: 54, h: 54, draw: drawSocks },
  shirt: { w: 64, h: 62, draw: drawShirt },
  pants: { w: 54, h: 72, draw: drawPants },
};

// ---- characters (feet at the bottom center) ----

function drawRaccoon(g: G, body: number, scale: number, apron: boolean): void {
  const s = (v: number) => v * scale;
  const cx = s(40);
  // striped tail behind the body
  g.fillStyle(shade(body, 0.75), 1).fillEllipse(s(66), s(72), s(22), s(40));
  g.lineStyle(3, INK, 1).strokeEllipse(s(66), s(72), s(22), s(40));
  g.fillStyle(INK, 1).fillRect(s(56), s(62), s(20), s(5)).fillRect(s(56), s(76), s(20), s(5));
  // body
  g.fillStyle(body, 1).fillEllipse(cx, s(78), s(46), s(44));
  g.lineStyle(3, INK, 1).strokeEllipse(cx, s(78), s(46), s(44));
  g.fillStyle(shade(body, 1.2), 1).fillEllipse(cx, s(82), s(26), s(26)); // belly
  if (apron) {
    g.fillStyle(0xffffff, 1).fillRect(cx - s(13), s(70), s(26), s(26));
    g.lineStyle(2, INK, 1).strokeRect(cx - s(13), s(70), s(26), s(26));
  }
  // ears
  for (const ex of [-17, 17]) {
    g.fillStyle(body, 1).fillCircle(cx + s(ex), s(20), s(10));
    g.lineStyle(3, INK, 1).strokeCircle(cx + s(ex), s(20), s(10));
    g.fillStyle(INK, 1).fillCircle(cx + s(ex), s(20), s(4));
  }
  // head with the mask
  g.fillStyle(body, 1).fillCircle(cx, s(40), s(24));
  g.lineStyle(3, INK, 1).strokeCircle(cx, s(40), s(24));
  g.fillStyle(INK, 1).fillEllipse(cx, s(38), s(42), s(14));
  g.fillStyle(0xffffff, 1).fillCircle(cx - s(9), s(37), s(4)).fillCircle(cx + s(9), s(37), s(4));
  g.fillStyle(INK, 1).fillCircle(cx, s(50), s(4)); // nose
  // feet
  g.fillStyle(shade(body, 0.6), 1).fillEllipse(cx - s(12), s(99), s(16), s(8)).fillEllipse(cx + s(12), s(99), s(16), s(8));
}

// ---- stations ----

function drawBasket(g: G, wicker: number): void {
  const w = 110;
  fillOutlined(g, [[6, 26], [w - 6, 26], [w - 16, 74], [16, 74]], wicker);
  g.lineStyle(2, shade(wicker, 0.6), 1);
  for (let y = 36; y < 72; y += 9) g.lineBetween(10 + (y - 26) * 0.2, y, w - 10 - (y - 26) * 0.2, y);
  for (let x = 24; x < w - 16; x += 14) g.lineBetween(x, 28, x + (x - w / 2) * -0.12, 72);
  // rim (opening)
  g.fillStyle(shade(wicker, 0.45), 1).fillEllipse(w / 2, 26, w - 6, 22);
  g.lineStyle(4, INK, 1).strokeEllipse(w / 2, 26, w - 6, 22);
}

function drawCrate(g: G): void {
  const wood = PAL.wood;
  fillOutlined(g, [[6, 22], [94, 22], [94, 74], [6, 74]], wood);
  fillOutlined(g, [[6, 22], [24, 6], [112, 6], [94, 22]], shade(wood, 1.25)); // top
  fillOutlined(g, [[94, 22], [112, 6], [112, 58], [94, 74]], shade(wood, 0.7)); // side
  g.lineStyle(3, PAL.woodDark, 1).lineBetween(8, 40, 92, 40).lineBetween(8, 57, 92, 57);
  // star = "hand in here for points"
  const star: number[][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 7 : 15;
    star.push([50 + Math.cos(a) * r, 48 + Math.sin(a) * r]);
  }
  fillOutlined(g, star, PAL.mustard, 2);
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

function drawCar(g: G): void {
  // cartoon car driving to the right: body, cabin, windows, wheels
  fillOutlined(g, [[8, 70], [8, 46], [30, 40], [62, 14], [140, 14], [170, 40], [210, 46], [214, 70]], PAL.mustard);
  g.fillStyle(shade(PAL.mustard, 0.8), 1).fillRect(10, 58, 202, 10);
  fillOutlined(g, [[70, 22], [102, 22], [102, 40], [52, 40]], PAL.glass, 2);
  fillOutlined(g, [[110, 22], [136, 22], [158, 40], [110, 40]], PAL.glass, 2);
  g.fillStyle(0xfff3b0, 1).fillCircle(206, 52, 6); // headlight
  for (const x of [52, 170]) {
    g.fillStyle(INK, 1).fillCircle(x, 72, 18);
    g.fillStyle(0xd9d9d9, 1).fillCircle(x, 72, 8);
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
  for (const type of Object.keys(CLOTHES_DRAW) as ClothesType[]) {
    const { w, h, draw } = CLOTHES_DRAW[type];
    bake(scene, TEX.clothes(type), w, h, (g) => draw(g, CLOTHES_COLORS[type], false));
    bake(scene, TEX.clothes(type, true), w, h, (g) => draw(g, shade(CLOTHES_COLORS[type], 0.8), true));
  }
  RACCOON_PLACEHOLDER_COLORS.forEach((color, i) => bake(scene, TEX.raccoon(i), 90, 106, (g) => drawRaccoon(g, color, 1, false)));
  bake(scene, TEX.helper, 66, 78, (g) => drawRaccoon(g, 0xa8a8a8, 0.72, true));
  bake(scene, TEX.basketDirty, 110, 80, (g) => drawBasket(g, 0xa07850));
  bake(scene, TEX.basketClean, 110, 80, (g) => drawBasket(g, 0xe8cf8a));
  bake(scene, TEX.crate, 116, 80, drawCrate);
  bake(scene, TEX.padArrow, TOUCH_BUTTON_SIZE, TOUCH_BUTTON_SIZE, (g) => drawPadArrow(g, TOUCH_BUTTON_SIZE));
  bake(scene, TEX.padAction, TOUCH_ACTION_SIZE, TOUCH_ACTION_SIZE, (g) => drawPadAction(g, TOUCH_ACTION_SIZE));
  bake(scene, TEX.padRing, TOUCH_ACTION_SIZE + 20, TOUCH_ACTION_SIZE + 20, (g) => drawPadRing(g, TOUCH_ACTION_SIZE + 20));
  bake(scene, TEX.car, 222, 92, drawCar);
  bake(scene, TEX.ball, 40, 40, drawBall);
  bake(scene, TEX.birdUp, 64, 46, (g) => drawBird(g, true));
  bake(scene, TEX.birdDown, 64, 46, (g) => drawBird(g, false));
  bake(scene, TEX.puddle, 200, 40, (g) => {
    g.fillStyle(0x6f9fc0, 0.85).fillEllipse(100, 20, 196, 34);
    g.fillStyle(0xbfe0f0, 0.7).fillEllipse(80, 15, 90, 10);
  });
  bake(scene, TEX.drop, 16, 16, (g) => g.fillStyle(0xffffff, 1).fillCircle(8, 8, 7));
  bake(scene, TEX.shadow, 60, 18, (g) => g.fillStyle(INK, 0.28).fillEllipse(30, 9, 58, 16));
}
