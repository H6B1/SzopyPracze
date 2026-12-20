import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { drawClothesAt, wetColor } from '../game/textures';
import { BACKDROPS, PAL, shade } from '../scene/palette';

type G = Phaser.GameObjects.Graphics;
type P = [number, number];

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const INK = PAL.outline;
const STEEL = 0xb8bfc4;

const pts = (p: P[]) => p.map(([x, y]) => new Phaser.Math.Vector2(x, y));
function shape(g: G, p: P[], fill: number, lw = 5): void {
  g.fillStyle(fill, 1).fillPoints(pts(p), true);
  if (lw > 0) g.lineStyle(lw, INK, 1).strokePoints(pts(p), true);
}

/** Flat cloud with the game's sky-colored stripes across its bottom. */
function cloud(g: G, x: number, y: number, s: number, sky: number): void {
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(x, y, 260 * s, 70 * s).fillEllipse(x - 50 * s, y - 25 * s, 120 * s, 80 * s).fillEllipse(x + 40 * s, y - 32 * s, 140 * s, 100 * s);
  g.lineStyle(5 * s, sky, 1);
  for (const dy of [8, 22]) g.lineBetween(x - 120 * s, y + dy * s, x + 120 * s, y + dy * s);
}

/** Wavy rows of hatching that spread out toward the viewer (low camera perspective). */
function hatchRows(g: G, top: number, bottom: number, color: number, rows: number, phase: number): void {
  for (let k = 1; k <= rows; k++) {
    const y = top + (bottom - top) * (k / rows) ** 1.7;
    g.lineStyle(2 + k * 0.35, color, 0.55);
    g.beginPath();
    for (let x = -10; x <= W + 10; x += 20) {
      const yy = y + Math.sin(x * 0.004 + k * 0.7 + phase) * (3 + k * 0.6);
      if (x === -10) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.strokePath();
  }
}

/** Versus: a close-up garden in a rush, with a big fence, the drying line and laundry all over the lawn. */
export function drawVersusGarden(g: G): void {
  const b = BACKDROPS.versus;
  g.fillStyle(b.sky, 1).fillRect(0, 0, W, H);
  g.fillStyle(b.skyDeep, 0.6).fillRect(0, 300, W, 140);
  cloud(g, 260, 120, 1.1, b.sky);
  cloud(g, 1050, 80, 0.8, b.sky);
  cloud(g, 1620, 150, 1.2, b.sky);

  // far hill and round trees peeking over the fence
  g.fillStyle(b.hillFar, 1).fillEllipse(500, 470, 1500, 260).fillEllipse(1550, 480, 1300, 230);
  for (const [x, y, r] of [[180, 380, 90], [330, 410, 70], [1380, 370, 100], [1540, 400, 76], [1760, 390, 88]] as const) {
    g.fillStyle(PAL.woodDark, 1).fillRect(x - 10, y, 20, 120);
    g.fillStyle(b.hillMid, 1).fillCircle(x, y, r);
    g.lineStyle(5, INK, 1).strokeCircle(x, y, r);
    g.lineStyle(3, b.hillMidLine, 0.8);
    for (let k = 1; k <= 3; k++) g.beginPath().arc(x, y, r * (0.3 + k * 0.18), Math.PI * 0.15, Math.PI * 0.85).strokePath();
  }

  // big wooden fence (close to the camera): rails, then pointed pickets with a shaded side
  const fenceTop = 430;
  const fenceBottom = 660;
  shape(g, [[0, 480], [W, 480], [W, 504], [0, 504]], PAL.woodDark, 4);
  shape(g, [[0, 590], [W, 590], [W, 614], [0, 614]], PAL.woodDark, 4);
  for (let x = -20; x < W; x += 84) {
    const w = 66;
    const top = fenceTop + ((x / 84) % 2 === 0 ? 0 : 10);
    shape(g, [[x, top + 26], [x + w / 2, top], [x + w, top + 26], [x + w, fenceBottom], [x, fenceBottom]], PAL.wood);
    g.fillStyle(shade(PAL.wood, 0.82), 1).fillRect(x + w * 0.66, top + 24, w * 0.3, fenceBottom - top - 26);
    g.lineStyle(3, PAL.woodDark, 0.7).lineBetween(x + 16, top + 50, x + 16, fenceBottom - 20);
  }

  // lawn with spreading furrows, stepping stones toward the viewer
  g.fillStyle(b.hillNear, 1).fillRect(0, 640, W, H - 640);
  g.lineStyle(5, INK, 0.8).lineBetween(0, 640, W, 640);
  hatchRows(g, 650, H + 40, b.hillNearLine, 16, 0.4);
  for (const [x, y, s] of [[1010, 690, 0.5], [960, 760, 0.65], [890, 850, 0.82], [800, 970, 1]] as const) {
    g.fillStyle(0xd9cfa8, 1).fillEllipse(x, y, 190 * s, 60 * s);
    g.lineStyle(4, INK, 1).strokeEllipse(x, y, 190 * s, 60 * s);
  }
  for (const [x, y] of [[120, 700], [640, 690], [1180, 760], [1470, 700], [1840, 820], [1330, 980]] as const) {
    for (const [dx, dy, c] of [[0, 0, PAL.coral], [16, 8, PAL.mustard], [-14, 10, 0xffffff]] as const) {
      g.lineStyle(3, b.hillNearLine, 1).lineBetween(x + dx, y + dy, x + dx, y + dy + 22);
      g.fillStyle(c, 1).fillCircle(x + dx, y + dy, 8);
      g.lineStyle(2, INK, 1).strokeCircle(x + dx, y + dy, 8);
    }
  }

  // drying line between two steel poles, sagging, with a few things still hanging
  for (const x of [70, W - 70]) {
    shape(g, [[x - 11, 170], [x + 11, 170], [x + 11, 700], [x - 11, 700]], STEEL);
    g.fillStyle(0xffffff, 0.6).fillRect(x - 6, 176, 5, 520);
    g.fillStyle(INK, 0.25).fillEllipse(x, 704, 80, 20);
  }
  const wireY = (x: number) => 190 + 110 * Math.sin((Math.PI * (x - 70)) / (W - 140));
  g.lineStyle(5, PAL.wire, 1).beginPath().moveTo(70, 190);
  for (let x = 70; x <= W - 70; x += 20) g.lineTo(x, wireY(x));
  g.strokePath();
  for (const [x, type, a] of [[560, 'socks', 0.1], [1180, 'shirt', -0.08], [1560, 'pants', 0.05]] as const) {
    drawClothesAt(g, type, x, wireY(x) + 70, 2.4, a, wetColor(type));
    g.fillStyle(PAL.mustard, 1).fillRect(x - 6, wireY(x) - 14, 12, 26);
    g.lineStyle(3, INK, 1).strokeRect(x - 6, wireY(x) - 14, 12, 26);
  }

  // laundry dropped all over the lawn in the hurry (bigger = closer)
  for (const [type, x, y, s, a] of [
    ['socks', 1240, 700, 1.4, 0.9],
    ['shirt', 1600, 760, 2, -0.5],
    ['pants', 1080, 880, 2.4, 1.3],
    ['socks', 1760, 990, 2.6, -0.3],
    ['shirt', 1350, 1010, 2.8, 0.35],
    ['pants', 660, 720, 1.5, -1.1],
  ] as const) {
    g.fillStyle(INK, 0.18).fillEllipse(x + 8, y + 26 * s, 60 * s, 16 * s);
    drawClothesAt(g, type, x, y, s, a);
  }
}

/** Co-op: a cozy blue room inside the house, with a window, a picture, a shelf and a rug. */
export function drawCoopRoom(g: G): void {
  const b = BACKDROPS.coop;
  const wall = 0xd4e9f7;
  const floorY = 780;

  // wallpaper with soft stripes, a border at the top
  g.fillStyle(wall, 1).fillRect(0, 0, W, floorY);
  g.fillStyle(0xc2def2, 1);
  for (let x = 20; x < W; x += 90) g.fillRect(x, 0, 30, floorY);
  g.fillStyle(0xf4f8fb, 1).fillRect(0, 0, W, 40);
  g.lineStyle(5, INK, 1).lineBetween(0, 40, W, 40);

  // window with the sky outside and curtains
  const wx0 = 1180;
  const wx1 = 1560;
  const wy0 = 130;
  const wy1 = 520;
  g.fillStyle(b.sky, 1).fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  g.fillStyle(b.hillFar, 1).fillEllipse(wx0 + 120, wy1 + 10, 420, 160);
  g.fillStyle(b.hillMid, 1).fillEllipse(wx1 - 80, wy1 + 20, 380, 130);
  cloud(g, wx0 + 230, wy0 + 110, 0.7, b.sky);
  g.fillStyle(0xffe28a, 1).fillCircle(wx0 + 90, wy0 + 80, 36);
  g.lineStyle(4, INK, 1).strokeCircle(wx0 + 90, wy0 + 80, 36);
  g.lineStyle(20, 0xf7f3ea, 1).strokeRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  g.lineStyle(14, 0xf7f3ea, 1).lineBetween((wx0 + wx1) / 2, wy0, (wx0 + wx1) / 2, wy1).lineBetween(wx0, (wy0 + wy1) / 2, wx1, (wy0 + wy1) / 2);
  g.lineStyle(5, INK, 1).strokeRect(wx0 - 10, wy0 - 10, wx1 - wx0 + 20, wy1 - wy0 + 20);
  shape(g, [[wx0 - 40, wy1 + 10], [wx1 + 40, wy1 + 10], [wx1 + 30, wy1 + 34], [wx0 - 30, wy1 + 34]], 0xf7f3ea); // sill
  for (const side of [-1, 1]) {
    const x = side < 0 ? wx0 - 30 : wx1 + 30;
    const out = side * 90;
    shape(g, [[x - out * 0.2, wy0 - 40], [x + out, wy0 - 40], [x + out * 0.8, wy1 + 60], [x + out * 0.1, wy1 + 40], [x - out * 0.05, wy0 + 260]], 0x6fb6ea);
    g.lineStyle(3, 0x4f8fc4, 1);
    for (let k = 1; k <= 3; k++) g.lineBetween(x + out * k * 0.25, wy0 - 30, x + out * k * 0.22, wy1 + 40);
  }
  shape(g, [[wx0 - 90, wy0 - 52], [wx1 + 90, wy0 - 52], [wx1 + 90, wy0 - 38], [wx0 - 90, wy0 - 38]], PAL.woodDark, 4); // rod

  // a framed picture of the raccoons' garden and a shelf with towels and a plant
  shape(g, [[260, 160], [560, 160], [560, 380], [260, 380]], PAL.wood);
  g.fillStyle(b.sky, 1).fillRect(282, 182, 256, 176);
  g.fillStyle(b.hillMid, 1).fillEllipse(360, 360, 260, 110);
  g.fillStyle(b.hillNear, 1).fillEllipse(480, 370, 240, 90);
  g.fillStyle(0xffe28a, 1).fillCircle(480, 230, 22);
  g.lineStyle(4, INK, 1).strokeRect(282, 182, 256, 176);
  shape(g, [[80, 520], [640, 520], [640, 544], [80, 544]], PAL.wood, 4);
  for (const [i, c] of [PAL.coral, 0xf7f3ea, PAL.mustard, 0x6fb6ea].entries()) {
    shape(g, [[120, 520 - (i + 1) * 30], [300, 520 - (i + 1) * 30], [300, 520 - i * 30], [120, 520 - i * 30]], c, 4);
  }
  shape(g, [[460, 440], [560, 440], [545, 520], [475, 520]], PAL.coral);
  for (const [dx, dy] of [[-40, -40], [0, -70], [40, -40], [-20, -20], [25, -15]] as const) {
    g.fillStyle(b.hillMid, 1).fillEllipse(510 + dx, 440 + dy, 46, 70);
    g.lineStyle(4, INK, 1).strokeEllipse(510 + dx, 440 + dy, 46, 70);
  }

  // skirting board and wooden floor boards spreading toward the viewer
  shape(g, [[-10, floorY - 26], [W + 10, floorY - 26], [W + 10, floorY], [-10, floorY]], 0xf7f3ea, 5);
  const wood = 0xdcae74;
  g.fillStyle(wood, 1).fillRect(0, floorY, W, H - floorY);
  g.lineStyle(5, INK, 1).lineBetween(0, floorY, W, floorY);
  let y = floorY;
  for (let k = 0; y < H; k++) {
    const h = 26 + k * 12;
    g.lineStyle(3, shade(wood, 0.7), 1).lineBetween(0, y + h, W, y + h);
    for (let x = (k % 2) * 160 - 40; x < W; x += 320 + k * 40) g.lineBetween(x, y, x, y + h);
    y += h;
  }

  // round rug where the friends stand
  g.fillStyle(0x7fb8e4, 1).fillEllipse(1400, 1000, 1100, 220);
  g.lineStyle(5, INK, 1).strokeEllipse(1400, 1000, 1100, 220);
  g.lineStyle(8, 0xeef6fc, 1).strokeEllipse(1400, 1000, 920, 170);
  g.lineStyle(6, 0x5f9ed4, 1).strokeEllipse(1400, 1000, 700, 120);
}
