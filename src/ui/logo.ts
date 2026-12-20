import Phaser from 'phaser';
import { getLanguage, t } from '../i18n';
import { DISPLAY_FONT } from './fonts';


const SIZE = 132; // font size in px
const PAD = 24;
const OUTLINE = '#2a2724';
const OUTLINE_W = 18;
const SHADOW_DY = 8;
const GREY_TOP = '#cbc6be';
const GREY_BOTTOM = '#8e8982';
const TAIL_DARK = '#3b3632';
const TAIL_LIGHT = '#d6d1c9';
const TAIL_RINGS = 6; // alternating bands, the last one (the tip) dark
const TAIL_DROP = 0.5; // tail reach below the baseline, in font sizes

interface TailPoint {
  x: number;
  y: number;
  r: number;
  band: number;
}

/** Bushy tail as a chain of circles along a curl: thick in the middle, round tip. */
function tailPoints(ax: number, base: number): TailPoint[] {
  const s = SIZE;
  const p0 = { x: ax, y: base - s * 0.14 };
  const c = { x: ax + s * 0.12, y: base + s * 0.5 };
  const p1 = { x: ax - s * 0.42, y: base + s * 0.4 };
  const steps = 48;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps;
    const u = 1 - k;
    return {
      x: u * u * p0.x + 2 * u * k * c.x + k * k * p1.x,
      y: u * u * p0.y + 2 * u * k * c.y + k * k * p1.y,
      r: s * (0.085 + 0.055 * Math.sin(Math.PI * Math.min(1, k * 1.15))),
      band: Math.min(TAIL_RINGS - 1, Math.floor(k * TAIL_RINGS)),
    };
  });
}

function drawTail(ctx: CanvasRenderingContext2D, pts: TailPoint[], pass: 'outline' | 'fill'): void {
  for (const p of pts) {
    ctx.beginPath();
    if (pass === 'outline') {
      ctx.arc(p.x, p.y, p.r + OUTLINE_W / 2, 0, Math.PI * 2);
    } else {
      ctx.fillStyle = (TAIL_RINGS - 1 - p.band) % 2 === 0 ? TAIL_DARK : TAIL_LIGHT;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/**
 * Game title drawn once into a texture: grey letters with a dark outline; the descender of the
 * first "y" is replaced by a striped raccoon tail. Needs the display font loaded first.
 */
export function logoTexture(scene: Phaser.Scene): string {
  const key = `logo-${getLanguage()}`; // the title is translated
  if (scene.textures.exists(key)) return key;
  const title = t('game.title');
  const font = `${SIZE}px ${DISPLAY_FONT}, sans-serif`;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const m = measure.measureText(title);
  const ascent = Math.ceil(m.actualBoundingBoxAscent);
  const yAt = title.indexOf('y');
  const below = Math.ceil(Math.max(m.actualBoundingBoxDescent, yAt >= 0 ? SIZE * (TAIL_DROP + 0.1) : 0));

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(m.width) + PAD * 2;
  canvas.height = ascent + below + PAD * 2 + SHADOW_DY;
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  ctx.lineJoin = 'round';
  ctx.lineWidth = OUTLINE_W;
  const x = PAD;
  const base = PAD + ascent;

  // the "y" loses its own descender (clipped out) and gets the tail instead
  let tail: TailPoint[] = [];
  const clipOutDescender = (c: CanvasRenderingContext2D = ctx) => {
    if (yAt < 0) return;
    const x0 = x + ctx.measureText(title.slice(0, yAt)).width - SIZE * 0.12;
    const x1 = x + ctx.measureText(title.slice(0, yAt + 1)).width + SIZE * 0.05;
    c.beginPath();
    c.rect(0, 0, canvas.width, canvas.height);
    c.rect(x0, base + SIZE * 0.02, x1 - x0, canvas.height);
    c.clip('evenodd');
  };
  if (yAt >= 0) {
    const yx = x + ctx.measureText(title.slice(0, yAt)).width;
    const yw = ctx.measureText('y').width;
    tail = tailPoints(yx + yw * 0.56, base);
  }

  // silhouette (outline of the letters and the tail), used for the shadow and the outline
  const silhouette = (c: CanvasRenderingContext2D) => {
    c.font = font;
    c.lineJoin = 'round';
    c.lineWidth = OUTLINE_W;
    c.strokeStyle = OUTLINE;
    c.fillStyle = OUTLINE;
    c.save();
    clipOutDescender(c);
    c.strokeText(title, x, base);
    c.restore();
    drawTail(c, tail, 'outline');
  };
  const shadow = document.createElement('canvas');
  shadow.width = canvas.width;
  shadow.height = canvas.height;
  silhouette(shadow.getContext('2d')!);
  ctx.globalAlpha = 0.35;
  ctx.drawImage(shadow, 0, SHADOW_DY);
  ctx.globalAlpha = 1;
  ctx.drawImage(shadow, 0, 0);

  // fills over the outline, so the tail and the "y" blend into one shape
  const grey = ctx.createLinearGradient(0, base - ascent, 0, base);
  grey.addColorStop(0, GREY_TOP);
  grey.addColorStop(1, GREY_BOTTOM);
  ctx.fillStyle = grey;
  ctx.save();
  clipOutDescender();
  ctx.fillText(title, x, base);
  ctx.restore();
  drawTail(ctx, tail, 'fill');

  scene.textures.addCanvas(key, canvas);
  return key;
}
