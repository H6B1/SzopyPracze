import { GAME_WIDTH } from '../config';
import type { Edges } from '../core/view';
import { Rng } from '../core/rng';
import { BACKDROPS, PAL, shade } from '../scene/palette';
import { css, linear, radial, roundRect, type Ctx } from './paint';

const W = GAME_WIDTH;
const INK = PAL.outline;
type P = [number, number];

/** Both pictures are painted in design coordinates and reach the edges `e` of the screen, whatever its shape. */
function path(c: Ctx, pts: P[]): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

function shape(c: Ctx, pts: P[], fill: string | CanvasGradient, line = 4, ink = 0.85): void {
  path(c, pts);
  c.fillStyle = fill;
  c.fill();
  if (line <= 0) return;
  c.lineWidth = line;
  c.strokeStyle = css(INK, ink);
  c.stroke();
}

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

/** Soft shadow on the ground. */
export function groundShadow(c: Ctx, x: number, y: number, rx: number, ry: number, alpha: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  c.fillStyle = radial(c, 0, 0, rx, [[0, css(0x14283c, alpha)], [0.5, css(0x14283c, alpha * 0.7)], [1, css(0x14283c, 0)]]);
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

/** Puffy cloud: white on top, a little of the sky in its shadow. The box is 420 x 190, the middle at (210, 110). */
export const CLOUD_BOX = { w: 420, h: 190 };
export function paintCloud(c: Ctx, shadeColor: number): void {
  const puffs: [number, number, number][] = [[80, 126, 42], [138, 92, 58], [214, 74, 66], [284, 98, 54], [342, 128, 40], [210, 128, 52], [140, 132, 38], [280, 134, 38]];
  c.beginPath();
  for (const [x, y, r] of puffs) {
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, Math.PI * 2);
  }
  c.save();
  c.clip();
  c.fillStyle = linear(c, 0, 10, 0, 172, [[0, '#ffffff'], [0.55, '#ffffff'], [1, css(shadeColor)]]);
  c.fillRect(0, 0, CLOUD_BOX.w, CLOUD_BOX.h);
  for (const [x, y, r] of puffs.slice(0, 5)) {
    c.fillStyle = radial(c, x - r * 0.25, y - r * 0.3, r * 1.05, [[0, 'rgba(255,255,255,0.95)'], [0.7, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
  }
  c.restore();
}

function ridge(c: Ctx, e: Edges, y: number, amp: number, f: number, phase: number, colors: [number, number], bottom: number): void {
  c.beginPath();
  c.moveTo(e.left, bottom);
  for (let x = e.left; x <= e.right + 10; x += 10) c.lineTo(x, y + Math.sin(x * f + phase) * amp + Math.sin(x * f * 2.7 + phase * 2) * amp * 0.3);
  c.lineTo(e.right + 10, bottom);
  c.closePath();
  c.fillStyle = linear(c, 0, y - amp, 0, bottom, [[0, css(colors[0])], [1, css(colors[1])]]);
  c.fill();
}

/** Leafy tree as a bunch of lit balls. */
function tree(c: Ctx, x: number, y: number, s: number, color: number): void {
  c.fillStyle = linear(c, x - 12 * s, 0, x + 12 * s, 0, [[0, css(shade(PAL.wood, 0.95))], [1, css(PAL.woodDark)]]);
  c.fillRect(x - 11 * s, y - 70 * s, 22 * s, 90 * s);
  const balls: P[] = [[-52, -92], [50, -88], [0, -78], [-30, -142], [34, -146], [0, -178]];
  c.fillStyle = css(shade(color, 0.42));
  for (const [dx, dy] of balls) {
    c.beginPath();
    c.arc(x + dx * s, y + dy * s, 57 * s, 0, Math.PI * 2);
    c.fill();
  }
  for (const [dx, dy] of balls) {
    const [bx, by, r] = [x + dx * s, y + dy * s, 53 * s];
    ellipse(c, bx, by, r, r, radial(c, bx - r * 0.35, by - r * 0.45, r * 1.5, [[0, css(shade(color, 1.35))], [0.45, css(color)], [1, css(shade(color, 0.62))]]));
  }
}

/** A neighbour's house peeking over the fence. */
function house(c: Ctx, x: number, y: number, s: number, wall: number, roof: number): void {
  const X = (v: number) => x + v * s;
  const Y = (v: number) => y + v * s;
  shape(c, [[X(48), Y(-196)], [X(84), Y(-196)], [X(84), Y(-300)], [X(48), Y(-300)]], linear(c, X(48), 0, X(84), 0, [[0, css(PAL.wood)], [1, css(PAL.woodDark)]]), 4 * s);
  shape(c, [[X(-120), Y(-150)], [X(0), Y(-262)], [X(120), Y(-150)], [X(120), Y(0)], [X(-120), Y(0)]], linear(c, X(-120), 0, X(120), 0, [[0, css(shade(wall, 1.05))], [1, css(shade(wall, 0.82))]]), 4 * s);
  const tiles = linear(c, X(-140), Y(-280), X(140), Y(-130), [[0, css(shade(roof, 1.25))], [1, css(shade(roof, 0.75))]]);
  shape(c, [[X(0), Y(-292)], [X(150), Y(-150)], [X(134), Y(-128)], [X(0), Y(-254)], [X(-134), Y(-128)], [X(-150), Y(-150)]], tiles, 4 * s);
  for (const wx of [-62, 62]) {
    shape(c, [[X(wx - 30), Y(-128)], [X(wx + 30), Y(-128)], [X(wx + 30), Y(-62)], [X(wx - 30), Y(-62)]], linear(c, X(wx - 30), Y(-128), X(wx + 30), Y(-62), [[0, '#fdf3c4'], [0.5, '#cfe9ee'], [1, '#93c4d6']]), 4 * s);
    c.strokeStyle = '#fffaf0';
    c.lineWidth = 5 * s;
    c.beginPath();
    c.moveTo(X(wx), Y(-126));
    c.lineTo(X(wx), Y(-64));
    c.moveTo(X(wx - 28), Y(-95));
    c.lineTo(X(wx + 28), Y(-95));
    c.stroke();
  }
  ellipse(c, X(0), Y(-190), 20 * s, 20 * s, '#cfe9ee');
  c.strokeStyle = css(INK, 0.85);
  c.lineWidth = 4 * s;
  c.stroke();
}

const FENCE_TOP = 470;
export const LAWN_Y = 640;
export const WIRE = { x0: 60, x1: W - 60, y: 236, sag: 84 };
/** Height of the drying line at x. */
export const wireY = (x: number): number => WIRE.y + WIRE.sag * Math.sin((Math.PI * (x - WIRE.x0)) / (WIRE.x1 - WIRE.x0));

/** Versus: a sunny garden: hills and the neighbours behind a fence, a mown lawn with flowers, a drying line. */
export function paintVersusGarden(c: Ctx, e: Edges): void {
  const b = BACKDROPS.versus;
  const rng = new Rng(77);
  const width = e.right - e.left;
  c.fillStyle = linear(c, 0, e.top, 0, 600, [[0, '#6fc3dc'], [0.45, '#b4e4e0'], [0.8, '#f0f3cf'], [1, '#fdeec0']]);
  c.fillRect(e.left, e.top, width, 700 - e.top);
  c.fillStyle = radial(c, 60, 40, 1050, [[0, 'rgba(255,246,205,0.95)'], [0.25, 'rgba(255,241,190,0.5)'], [1, 'rgba(255,241,190,0)']]);
  c.fillRect(e.left, e.top, width, 700 - e.top);

  // hills, paler and bluer the farther they are, with haze between them
  ridge(c, e, 412, 34, 0.0032, 0.6, [0xb5dccb, 0xd4ead2], 660);
  ridge(c, e, 452, 26, 0.0046, 2.4, [0x9ccb96, 0xc3e0a6], 660);
  for (let x = e.left - 40; x < e.right + 60; x += rng.range(46, 120)) {
    const y = 452 + Math.sin(x * 0.0046 + 2.4) * 26 + 8;
    const r = rng.range(12, 24);
    ellipse(c, x, y - r * 0.6, r, r * 1.15, radial(c, x - r * 0.4, y - r, r * 1.6, [[0, '#a9d38f'], [1, '#6ea876']]));
  }
  ridge(c, e, 512, 18, 0.0062, 4.4, [b.hillMid, shade(b.hillMid, 0.92)], 660);
  tree(c, 175, 520, 1.2, 0x82b548);
  tree(c, 905, 530, 0.95, 0x74a944);
  tree(c, 1200, 520, 1.25, 0x82b548);
  tree(c, 1800, 530, 1.1, 0x74a944);
  tree(c, e.right - 20, 520, 1.1, 0x82b548);
  house(c, 665, 560, 0.98, 0xf6e4bd, 0xd96a4c);
  house(c, 1490, 560, 1.05, 0xd9e6ee, 0x5d86ab);
  c.fillStyle = linear(c, 0, 400, 0, 600, [[0, 'rgba(255,246,214,0)'], [1, 'rgba(255,246,214,0.4)']]);
  c.fillRect(e.left, 400, width, 200);

  // the fence: two rails, then rounded pickets lit from the left
  const rail = (y: number) => {
    c.fillStyle = linear(c, 0, y, 0, y + 24, [[0, css(shade(PAL.wood, 1.05))], [1, css(PAL.woodDark)]]);
    c.fillRect(e.left, y, width, 24);
  };
  rail(510);
  rail(592);
  const first = Math.floor(e.left / 84) * 84 - 20;
  for (let x = first, k = 0; x < e.right; x += 84, k++) {
    const tone = 1.08 + (((k * 7) % 5) - 2) * 0.035;
    const top = FENCE_TOP + ((k * 3) % 4) * 3;
    c.beginPath();
    c.moveTo(x, LAWN_Y + 16);
    c.lineTo(x, top + 30);
    c.quadraticCurveTo(x + 4, top + 18, x + 33, top);
    c.quadraticCurveTo(x + 62, top + 18, x + 66, top + 30);
    c.lineTo(x + 66, LAWN_Y + 16);
    c.closePath();
    c.fillStyle = linear(c, x, 0, x + 66, 0, [[0, css(shade(PAL.wood, tone * 1.28))], [0.25, css(shade(PAL.wood, tone * 1.1))], [0.7, css(shade(PAL.wood, tone * 0.95))], [1, css(shade(PAL.wood, tone * 0.72))]]);
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = css(0x4b2a1c, 0.9);
    c.stroke();
    c.lineWidth = 2; // grain
    c.strokeStyle = css(PAL.woodDark, 0.4);
    for (const gx of [18, 44]) {
      c.beginPath();
      c.moveTo(x + gx, top + 44 + ((k * 13) % 20));
      c.quadraticCurveTo(x + gx + 5, top + 90, x + gx, LAWN_Y - 14 - ((k * 11) % 30));
      c.stroke();
    }
    for (const ny of [521, 603]) ellipse(c, x + 33, ny, 4, 4, css(0x4b2a1c, 0.75));
  }
  c.fillStyle = linear(c, 0, 540, 0, LAWN_Y + 10, [[0, 'rgba(30,50,30,0)'], [1, 'rgba(30,50,30,0.42)']]);
  c.fillRect(e.left, 540, width, LAWN_Y - 530);

  // the lawn: mown in stripes that run toward the viewer
  c.fillStyle = linear(c, 0, LAWN_Y, 0, e.bottom, [[0, '#a9cf58'], [0.35, '#93c04a'], [1, '#5f973a']]);
  c.fillRect(e.left, LAWN_Y, width, e.bottom - LAWN_Y);
  const vanish = { x: W * 0.45, y: 330 };
  const at = (k: number, y: number) => vanish.x + (k * 150 * (y - vanish.y)) / (LAWN_Y - vanish.y);
  c.fillStyle = 'rgba(232,247,160,0.2)';
  for (let k = -14; k < 16; k += 2) {
    path(c, [[at(k, LAWN_Y), LAWN_Y], [at(k + 1, LAWN_Y), LAWN_Y], [at(k + 1, e.bottom), e.bottom], [at(k, e.bottom), e.bottom]]);
    c.fill();
  }
  c.fillStyle = linear(c, 0, LAWN_Y, 0, LAWN_Y + 62, [[0, 'rgba(25,56,28,0.5)'], [1, 'rgba(25,56,28,0)']]); // shadow of the fence
  c.fillRect(e.left, LAWN_Y, width, 62);
  c.fillStyle = radial(c, 420, 760, 820, [[0, 'rgba(255,250,190,0.36)'], [1, 'rgba(255,250,190,0)']]);
  c.fillRect(e.left, LAWN_Y, width, e.bottom - LAWN_Y);

  // grass and flowers, bigger toward the viewer
  const blade = (x: number, y: number, dx: number, h: number, w: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - w, y);
    c.quadraticCurveTo(x + dx * 0.2 - w * 0.4, y - h * 0.6, x + dx, y - h);
    c.quadraticCurveTo(x + dx * 0.3 + w * 0.7, y - h * 0.5, x + w, y);
    c.fill();
  };
  const plants = Array.from({ length: 260 }, () => ({ x: rng.range(e.left, e.right), y: LAWN_Y + 12 + (e.bottom - LAWN_Y) * rng.next() ** 1.3, flower: rng.next() < 0.2 })).sort((p, q) => p.y - q.y);
  for (const { x, y, flower } of plants) {
    const s = 0.35 + (y - LAWN_Y) / 520;
    const dark = rng.next() < 0.6;
    const color = dark ? 'rgba(66,116,44,0.75)' : 'rgba(196,224,110,0.8)';
    for (const dx of [-13, -4, 5, 14]) blade(x + dx * 0.6 * s, y, dx * s, rng.range(18, 32) * s, 2.6 * s, color);
    if (!flower) continue;
    const petals = ['#ffffff', '#ffd75e', '#ff8f73', '#ffc3d8'][Math.floor(rng.next() * 4)];
    const fy = y - 30 * s;
    c.strokeStyle = 'rgba(66,116,44,0.9)';
    c.lineWidth = 3 * s;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, fy);
    c.stroke();
    for (let k = 0; k < 6; k++) ellipse(c, x + Math.cos((k * Math.PI) / 3) * 8 * s, fy + Math.sin((k * Math.PI) / 3) * 7 * s, 5.6 * s, 5.2 * s, petals);
    ellipse(c, x, fy, 4.6 * s, 4.2 * s, petals === '#ffd75e' ? '#d9822e' : '#ffce4a');
  }

  // the drying line between two steel poles
  for (const x of [WIRE.x0, WIRE.x1]) {
    groundShadow(c, x + 22, 706, 90, 16, 0.4);
    shape(c, [[x - 10, WIRE.y - 24], [x + 10, WIRE.y - 24], [x + 10, 702], [x - 10, 702]], linear(c, x - 10, 0, x + 10, 0, [[0, '#8d999f'], [0.3, '#f6fafb'], [0.6, '#b9c4c9'], [1, '#6f7c84']]), 4);
    ellipse(c, x, WIRE.y - 30, 15, 15, radial(c, x - 5, WIRE.y - 36, 22, [[0, '#ffffff'], [1, '#7f8c94']]));
    c.lineWidth = 4;
    c.strokeStyle = css(INK, 0.85);
    c.stroke();
  }
  for (const [lw, color, dy] of [[5, css(PAL.wire), 0], [2, 'rgba(255,255,255,0.6)', -1.5]] as const) {
    c.lineWidth = lw;
    c.strokeStyle = color;
    c.beginPath();
    for (let x = WIRE.x0; x <= WIRE.x1; x += 20) c.lineTo(x, wireY(x) + dy);
    c.stroke();
  }
}

const FLOOR_Y = 780;
export const RUG = { x: 1440, y: 990 };

/** Co-op: a cozy blue room with the sun coming in through the window. */
export function paintCoopRoom(c: Ctx, e: Edges): void {
  const width = e.right - e.left;
  const rng = new Rng(31);
  // wallpaper: soft stripes with little drops, a cornice above
  c.fillStyle = linear(c, 0, e.top, 0, FLOOR_Y, [[0, '#b5d6ef'], [0.6, '#cde5f6'], [1, '#dcedf7']]);
  c.fillRect(e.left, e.top, width, FLOOR_Y - e.top);
  for (let x = Math.floor(e.left / 90) * 90 + 20; x < e.right; x += 90) {
    c.fillStyle = 'rgba(142,190,228,0.32)';
    c.fillRect(x, e.top, 34, FLOOR_Y - e.top);
    c.fillStyle = 'rgba(255,255,255,0.65)';
    for (let y = Math.floor(e.top / 84) * 84 + 80; y < 560; y += 84) {
      c.beginPath();
      c.moveTo(x + 62, y - 11);
      c.quadraticCurveTo(x + 72, y + 4, x + 62, y + 7);
      c.quadraticCurveTo(x + 52, y + 4, x + 62, y - 11);
      c.fill();
    }
  }
  const board = (y: number, h: number) => {
    c.fillStyle = linear(c, 0, y, 0, y + h, [[0, '#ffffff'], [0.7, '#eef3f6'], [1, '#c4d3df']]);
    c.fillRect(e.left, y, width, h);
    c.fillStyle = css(0x3f5f78, 0.55);
    c.fillRect(e.left, y + h, width, 3);
    c.fillStyle = linear(c, 0, y + h, 0, y + h + 26, [[0, 'rgba(30,60,90,0.22)'], [1, 'rgba(30,60,90,0)']]);
    c.fillRect(e.left, y + h, width, 26);
  };
  c.fillStyle = '#ffffff';
  c.fillRect(e.left, e.top, width, Math.max(0, -e.top) + 4);
  board(0, 34);

  // white panelling along the bottom of the wall
  c.fillStyle = linear(c, 0, 600, 0, FLOOR_Y, [[0, '#f7fafc'], [1, '#d8e4ed']]);
  c.fillRect(e.left, 600, width, FLOOR_Y - 600);
  for (let x = Math.floor(e.left / 170) * 170 + 16; x < e.right; x += 170) {
    roundRect(c, x, 640, 138, 88, 8);
    c.fillStyle = linear(c, 0, 640, 0, 728, [[0, '#dde8f0'], [1, '#f3f8fb']]);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(100,135,165,0.5)';
    c.stroke();
  }
  board(592, 18);

  // the window: a sunny landscape behind white bars
  const [x0, x1, y0, y1] = [1120, 1450, 176, 540];
  c.save();
  c.beginPath();
  c.rect(x0, y0, x1 - x0, y1 - y0);
  c.clip();
  c.fillStyle = linear(c, 0, y0, 0, y1, [[0, '#7cc4ee'], [0.6, '#cdeaf3'], [1, '#fff3cd']]);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.fillStyle = radial(c, x0 + 70, y0 + 60, 260, [[0, '#ffffff'], [0.12, 'rgba(255,244,190,0.95)'], [1, 'rgba(255,244,190,0)']]);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.save();
  c.translate(x0 + 150, y0 + 70);
  c.scale(0.5, 0.5);
  paintCloud(c, 0xc4dff0);
  c.restore();
  const frame: Edges = { left: x0, right: x1, top: y0, bottom: y1 };
  ridge(c, frame, y1 - 100, 16, 0.014, 0.4, [0xa9d3c4, 0xcfe7d2], y1);
  ridge(c, frame, y1 - 56, 14, 0.019, 2.6, [0xb4d873, 0x93bd52], y1);
  tree(c, x1 - 70, y1 - 26, 0.55, 0x82b548);
  c.restore();
  const bars = (line: number, color: string) => {
    c.lineWidth = line;
    c.strokeStyle = color;
    c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    c.beginPath();
    c.moveTo((x0 + x1) / 2, y0);
    c.lineTo((x0 + x1) / 2, y1);
    c.moveTo(x0, (y0 + y1) / 2 - 20);
    c.lineTo(x1, (y0 + y1) / 2 - 20);
    c.stroke();
  };
  bars(26, css(0x35566e, 0.8));
  bars(19, '#ffffff');
  bars(5, '#dbe7ef');
  shape(c, [[x0 - 44, y1 + 8], [x1 + 44, y1 + 8], [x1 + 34, y1 + 34], [x0 - 34, y1 + 34]], linear(c, 0, y1 + 8, 0, y1 + 34, [[0, '#ffffff'], [1, '#c8d6e1']]), 3, 0.6);

  // curtains: folds as soft waves of light
  for (const side of [-1, 1]) {
    const inner = side < 0 ? x0 + 18 : x1 - 18;
    const outer = side < 0 ? x0 - 96 : x1 + 96;
    c.beginPath();
    c.moveTo(outer, y0 - 44);
    c.lineTo(inner + side * -26, y0 - 44);
    c.bezierCurveTo(inner - side * 20, y0 + 150, inner + side * 20, y0 + 220, inner + side * 34, y1 + 58);
    for (let k = 1; k <= 4; k++) {
      const [from, to] = [inner + side * 34, outer - side * 4];
      const px = from + ((to - from) * k) / 4;
      c.quadraticCurveTo(px - (to - from) / 8, y1 + 74, px, y1 + 58);
    }
    c.closePath();
    const folds = c.createLinearGradient(Math.min(inner, outer) - 30, 0, Math.max(inner, outer) + 30, 0);
    for (let k = 0; k <= 12; k++) folds.addColorStop(k / 12, k % 2 ? '#3f8fcb' : '#8fcbf3');
    c.fillStyle = folds;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = css(0x1f4a6b, 0.8);
    c.stroke();
    c.fillStyle = linear(c, 0, y0 - 44, 0, y1 + 58, [[0, 'rgba(20,50,90,0.32)'], [0.25, 'rgba(20,50,90,0)'], [1, 'rgba(20,50,90,0.18)']]);
    c.fill();
  }
  roundRect(c, x0 - 130, y0 - 60, x1 - x0 + 260, 16, 8);
  c.fillStyle = linear(c, 0, y0 - 60, 0, y0 - 44, [[0, '#d99a63'], [1, '#7d4a2c']]);
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = css(INK, 0.8);
  c.stroke();
  for (const x of [x0 - 134, x1 + 134]) {
    ellipse(c, x, y0 - 52, 15, 15, radial(c, x - 5, y0 - 58, 20, [[0, '#ffd9a8'], [1, '#8a5230']]));
    c.stroke();
  }

  // a framed picture, and a shelf with towels and a plant on the other side of the window
  const picture = (x: number, y: number, w: number, h: number) => {
    c.save();
    c.shadowColor = 'rgba(20,50,80,0.45)';
    c.shadowBlur = 16;
    c.shadowOffsetY = 9;
    c.fillStyle = linear(c, x, y, x + w, y + h, [[0, '#e0a56d'], [0.5, '#b9744a'], [1, '#8a5230']]);
    c.fillRect(x, y, w, h);
    c.restore();
    const f = { left: x + 18, right: x + w - 18, top: y + 18, bottom: y + h - 18 };
    c.save();
    c.beginPath();
    c.rect(f.left, f.top, f.right - f.left, f.bottom - f.top);
    c.clip();
    c.fillStyle = linear(c, 0, f.top, 0, f.bottom, [[0, '#ffd9a0'], [1, '#fff4d6']]);
    c.fillRect(f.left, f.top, w, h);
    ellipse(c, f.left + 60, f.top + 44, 22, 22, '#fff7dc');
    ridge(c, f, f.bottom - 52, 12, 0.02, 1, [0xa8cfa0, 0xbfdca0], f.bottom);
    ridge(c, f, f.bottom - 26, 9, 0.027, 3, [0x86b552, 0x6d9c42], f.bottom);
    house(c, f.right - 70, f.bottom - 14, 0.3, 0xf6e4bd, 0xd96a4c);
    c.restore();
  };
  picture(520, 180, 270, 190);
  const shelfY = 452;
  c.save();
  c.shadowColor = 'rgba(20,50,80,0.4)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 14;
  roundRect(c, 1620, shelfY, 290, 20, 6);
  c.fillStyle = linear(c, 0, shelfY, 0, shelfY + 20, [[0, '#d79561'], [1, '#8a5230']]);
  c.fill();
  c.restore();
  [PAL.coral, 0xf7f3ea, PAL.mustard, 0x6fb6ea].forEach((color, i) => {
    const y = shelfY - (i + 1) * 27;
    roundRect(c, 1642 + (i % 2) * 5, y, 128, 27, 12);
    c.fillStyle = linear(c, 0, y, 0, y + 27, [[0, css(shade(color, 1.15))], [1, css(shade(color, 0.74))]]);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = css(INK, 0.7);
    c.stroke();
  });
  for (let k = 0; k < 11; k++) {
    const a = -Math.PI / 2 + (k - 5) * 0.27;
    const len = 78 - Math.abs(k - 5) * 5;
    c.save();
    c.translate(1838, shelfY - 58);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.5, -20, len, 0);
    c.quadraticCurveTo(len * 0.5, 20, 0, 0);
    c.fillStyle = linear(c, 0, -10, 0, 12, [[0, k % 2 ? '#a8d765' : '#8cc152'], [1, '#4f8a3a']]);
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(40,80,35,0.7)';
    c.stroke();
    c.restore();
  }
  shape(c, [[1798, shelfY - 62], [1878, shelfY - 62], [1866, shelfY], [1810, shelfY]], linear(c, 1798, 0, 1878, 0, [[0, '#f59a7c'], [0.4, '#e2674a'], [1, '#a94430']]), 3, 0.7);

  // floor boards, spreading toward the viewer
  board(FLOOR_Y - 30, 28);
  c.fillStyle = linear(c, 0, FLOOR_Y, 0, e.bottom, [[0, '#c68f58'], [0.4, '#dba76c'], [1, '#e9bb80']]);
  c.fillRect(e.left, FLOOR_Y, width, e.bottom - FLOOR_Y);
  const away = { x: 1240, y: 120 };
  const plank = (k: number, y: number) => away.x + (k * 120 * (y - away.y)) / (FLOOR_Y - away.y);
  for (let k = -16; k < 16; k++) {
    path(c, [[plank(k, FLOOR_Y), FLOOR_Y], [plank(k + 1, FLOOR_Y), FLOOR_Y], [plank(k + 1, e.bottom), e.bottom], [plank(k, e.bottom), e.bottom]]);
    c.fillStyle = `rgba(${rng.next() < 0.5 ? '110,60,20' : '255,226,170'},${rng.range(0.03, 0.17)})`;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(112,66,30,0.5)';
    c.stroke();
    const y = FLOOR_Y + rng.range(20, 260); // the end of a board
    c.beginPath();
    c.moveTo(plank(k, y), y);
    c.lineTo(plank(k + 1, y), y);
    c.stroke();
  }
  c.fillStyle = linear(c, 0, FLOOR_Y, 0, FLOOR_Y + 60, [[0, 'rgba(70,36,14,0.45)'], [1, 'rgba(70,36,14,0)']]);
  c.fillRect(e.left, FLOOR_Y, width, 60);

  // a thick round rug
  const { x: rx, y: ry } = RUG;
  groundShadow(c, rx + 10, ry + 22, 640, 128, 0.42);
  ellipse(c, rx, ry + 12, 560, 104, '#3f78a8');
  for (const [k, from, to] of [[1, '#6fb0e2', '#5a9bd0'], [0.88, '#f4f9fd', '#dbe8f2'], [0.8, '#86c0ec', '#69a9dc'], [0.5, '#ffe3a3', '#f3c978'], [0.45, '#9ccff3', '#7db9e6']] as const) {
    ellipse(c, rx, ry, 560 * k, 104 * k, linear(c, rx - 560, 0, rx + 560, 0, [[0, from], [1, to]]));
  }

  // two bright patches where the sun falls on the floor, with the shadow of the window's bar between them
  c.save();
  c.shadowColor = 'rgba(255,244,196,0.55)';
  c.shadowBlur = 22;
  c.shadowOffsetX = e.right * 2; // only the soft shadows are seen, the shapes stay off the picture
  for (const [a, b] of [[0, 0.46], [0.54, 1]]) {
    const X = (k: number, y: number) => 1010 + (y - FLOOR_Y) * -0.55 + k * (330 + (y - FLOOR_Y) * 0.5) - e.right * 2;
    path(c, [[X(a, FLOOR_Y + 22), FLOOR_Y + 22], [X(b, FLOOR_Y + 22), FLOOR_Y + 22], [X(b, FLOOR_Y + 190), FLOOR_Y + 190], [X(a, FLOOR_Y + 190), FLOOR_Y + 190]]);
    c.fillStyle = '#000000';
    c.fill();
  }
  c.restore();
  c.fillStyle = radial(c, (x0 + x1) / 2, 360, 760, [[0, 'rgba(255,246,214,0.32)'], [1, 'rgba(255,246,214,0)']]);
  c.fillRect(e.left, e.top, width, e.bottom - e.top);
}

const BASKET = { w: 340, h: 190 };
/** Wicker basket seen from the front; its middle is in the middle of the box, the rim 30 px below the top. */
export const BASKET_BOX = BASKET;
export function paintBasket(c: Ctx): void {
  const [cx, top, bottom] = [BASKET.w / 2, 34, BASKET.h - 24];
  groundShadow(c, cx, bottom + 4, 160, 20, 0.5);
  const half = (y: number) => 138 - ((y - top) / (bottom - top)) * 26;
  c.save();
  path(c, [[cx - half(top), top], [cx + half(top), top], [cx + half(bottom), bottom], [cx - half(bottom), bottom]]);
  c.clip();
  c.fillStyle = linear(c, cx - 140, 0, cx + 140, 0, [[0, '#f6dc97'], [0.45, '#e3bd6c'], [1, '#a9783a']]);
  c.fillRect(0, 0, BASKET.w, BASKET.h);
  const [rows, cols] = [6, 13];
  const rh = (bottom - top) / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const cw = 280 / cols;
      const [x, y] = [cx - 140 + k * cw, top + r * rh];
      const over = (r + k) % 2 === 0;
      roundRect(c, x + 1, y + 2, cw - 2, rh - 4, 6);
      c.fillStyle = linear(c, 0, y, 0, y + rh, [[0, over ? 'rgba(255,240,190,0.6)' : 'rgba(120,76,28,0.12)'], [1, over ? 'rgba(150,98,40,0.35)' : 'rgba(110,66,24,0.5)']]);
      c.fill();
    }
  }
  c.restore();
  path(c, [[cx - half(top), top], [cx + half(top), top], [cx + half(bottom), bottom], [cx - half(bottom), bottom]]);
  c.lineWidth = 5;
  c.lineJoin = 'round';
  c.strokeStyle = css(INK);
  c.stroke();
  roundRect(c, cx - 150, top - 14, 300, 28, 14);
  c.fillStyle = linear(c, 0, top - 14, 0, top + 14, [[0, '#ffeab0'], [1, '#c48d45']]);
  c.fill();
  c.stroke();
}
