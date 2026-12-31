import Phaser from 'phaser';
import { shade } from '../scene/palette';

/** Painting on canvas: gradients, soft shadows and light, which Phaser's Graphics can't do. */
export type Ctx = CanvasRenderingContext2D;
type Stops = [number, string][];

/** CSS color of a 0xrrggbb number. */
export const css = (color: number, alpha = 1): string => `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${alpha})`;

function withStops(gradient: CanvasGradient, stops: Stops): CanvasGradient {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}
export const linear = (c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Stops): CanvasGradient => withStops(c.createLinearGradient(x0, y0, x1, y1), stops);
export const radial = (c: Ctx, x: number, y: number, r: number, stops: Stops, r0 = 0): CanvasGradient => withStops(c.createRadialGradient(x, y, r0, x, y, r), stops);

function newCanvas(w: number, h: number): { canvas: HTMLCanvasElement; c: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return { canvas, c: canvas.getContext('2d')! };
}

/** Texture painted once by `draw` (nothing happens if it exists already). */
export function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): string {
  if (scene.textures.exists(key)) return key;
  const { canvas, c } = newCanvas(w, h);
  draw(c);
  scene.textures.addCanvas(key, canvas);
  return key;
}

/**
 * Textures only this scene shows (keys starting with these words): thrown away when it ends and painted again next time. A phone has little memory
 * (each one takes it twice: the canvas and its copy on the graphics card) and its browser reloads a page that takes too much.
 */
export function dropWithScene(scene: Phaser.Scene, ...prefixes: string[]): void {
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    for (const key of scene.textures.getTextureKeys().filter((k) => prefixes.some((p) => k.startsWith(p)))) {
      const canvas = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
      scene.textures.remove(key);
      canvas.width = canvas.height = 0; // frees it now, not when the browser gets round to it
    }
  });
}

/** Rounded rectangle path. */
export function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Soft white spot; tint it and use it as a glow. */
export function glowTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'soft-glow', 256, 256, (c) => {
    c.fillStyle = radial(c, 128, 128, 128, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.55)'], [0.7, 'rgba(255,255,255,0.14)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 256, 256);
  });
}

export interface BoxLook {
  w: number;
  h: number;
  radius: number;
  fill: number;
  ink: number;
  border: number;
  /** How far down the shadow falls, and how soft it is. */
  drop: number;
  blur: number;
  /** Texture pixels per design pixel. */
  sharpness: number;
}

/** A card or a button: a gradient lit from above, a light edge under the outline and a soft shadow. Centered in its texture. */
export function boxTexture(scene: Phaser.Scene, b: BoxLook): string {
  const pad = b.drop + b.blur + b.border;
  const key = `box-${Object.values(b).join('-')}`;
  return canvasTexture(scene, key, (b.w + pad * 2) * b.sharpness, (b.h + pad * 2) * b.sharpness, (c) => {
    c.scale(b.sharpness, b.sharpness);
    c.translate(pad, pad);
    c.save();
    c.shadowColor = css(b.ink, 0.34);
    c.shadowBlur = b.blur * b.sharpness;
    c.shadowOffsetY = b.drop * b.sharpness;
    c.fillStyle = css(b.ink);
    roundRect(c, 0, 0, b.w, b.h, b.radius);
    c.fill();
    c.restore();
    c.fillStyle = linear(c, 0, 0, 0, b.h, [[0, css(shade(b.fill, 1.04))], [0.5, css(b.fill)], [1, css(shade(b.fill, 0.93))]]);
    roundRect(c, 0, 0, b.w, b.h, b.radius);
    c.fill();
    c.save();
    c.clip();
    // light along the top edge, shade along the bottom one
    c.lineWidth = b.border + 5;
    c.strokeStyle = linear(c, 0, 0, 0, b.h, [[0, 'rgba(255,255,255,0.7)'], [0.35, 'rgba(255,255,255,0)'], [0.7, css(b.ink, 0)], [1, css(b.ink, 0.13)]]);
    roundRect(c, 0, 0, b.w, b.h, b.radius);
    c.stroke();
    c.restore();
    c.lineWidth = b.border;
    c.strokeStyle = css(b.ink);
    c.stroke();
  });
}

/** Light falling on a painted figure: a spot (in texture pixels). */
export interface Spot {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

/**
 * Gives a flat picture in a canvas texture some volume: light on its upper left edges, shade on the lower right ones,
 * and soft spots of light. `depth` is how far from the edges this reaches, in texture pixels.
 */
export function giveVolume(scene: Phaser.Scene, key: string, depth: number, spots: Spot[] = []): void {
  const texture = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const picture = texture.getSourceImage() as HTMLCanvasElement;
  const { width: w, height: h } = picture;
  const { canvas: flat, c: f } = newCanvas(w, h);
  f.drawImage(picture, 0, 0);
  // everything around the figure casts its shadow (or light) inward; it is drawn off the canvas, so only the shadow shows
  const { canvas: around, c: a } = newCanvas(w + depth * 4, h + depth * 4);
  a.fillRect(0, 0, around.width, around.height);
  a.globalCompositeOperation = 'destination-out';
  a.drawImage(flat, depth * 2, depth * 2);
  const c = picture.getContext('2d')!;
  const away = around.width + w;
  const inward = (color: string, dx: number, blend: GlobalCompositeOperation) => {
    c.save();
    c.globalCompositeOperation = blend;
    c.shadowColor = color;
    c.shadowBlur = depth;
    c.shadowOffsetX = away + dx;
    c.shadowOffsetY = dx;
    c.drawImage(around, -depth * 2 - away, -depth * 2);
    c.restore();
  };
  inward('rgba(38,30,84,0.5)', -depth * 0.55, 'source-atop');
  inward('rgba(255,248,220,0.75)', depth * 0.4, 'overlay');
  c.save();
  c.globalCompositeOperation = 'overlay';
  for (const s of spots) {
    c.fillStyle = radial(c, s.x, s.y, s.r, [[0, `rgba(255,250,228,${s.alpha})`], [1, 'rgba(255,250,228,0)']]);
    c.fillRect(0, 0, w, h);
  }
  // blending also paints around the figure: cut it out again
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(flat, 0, 0);
  c.restore();
  texture.refresh();
}
