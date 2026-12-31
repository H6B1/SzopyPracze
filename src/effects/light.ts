import Phaser from 'phaser';
import { canvasTexture, glowTexture, linear, radial } from '../art/paint';
import type { SeasonChoice } from '../config';
import { VIEW } from '../core/view';
import { horizonY } from '../scene/drawBackdrop';

/** Light and motion of the screens: sunbeams, glowing dust, haze, dark corners, depth, and gleams running over things. */

/** Color of the light in every season, and how strong the sunbeams are. */
export const LIGHT: Record<SeasonChoice, { tint: number; beams: number }> = {
  random: { tint: 0xfff2cc, beams: 0.5 },
  spring: { tint: 0xfff0d8, beams: 0.5 },
  summer: { tint: 0xffe7a0, beams: 0.75 },
  autumn: { tint: 0xffcf94, beams: 0.6 },
  winter: { tint: 0xeaf5ff, beams: 0.4 },
};

/** The menu and a match are lit alike and gently (the first screen, a picture, has light of its own). */
const GENTLE = { sky: 0.13, glow: 0.38, haze: 0.24 };

/** Light in the landscape: a sky deeper at the top that glows over the hills, and haze in front of them at depth `hazeDepth`. */
export function addSkyLight(scene: Phaser.Scene, tint: number, skyDepth: number, hazeDepth: number): Phaser.GameObjects.Image[] {
  const y = horizonY() + 40;
  return [
    addFade(scene, 0x3f9fd8, VIEW.top, y, GENTLE.sky, 'top').setDepth(skyDepth),
    addFade(scene, tint, y - 330, y + 60, GENTLE.glow, 'bottom').setDepth(skyDepth),
    addFade(scene, tint, y - 90, y + 110, GENTLE.haze, 'middle').setDepth(hazeDepth),
  ];
}

/** Moving light goes away together with its animations. */
function stopWithIt(scene: Phaser.Scene, o: Phaser.GameObjects.Image): void {
  o.once(Phaser.GameObjects.Events.DESTROY, (_o: unknown, sceneEnds: boolean) => sceneEnds || scene.tweens.killTweensOf(o));
}

const RAYS_SIZE = 1024;
const BEAMS: [number, number, number][] = [[14, 5, 0.5], [25, 9, 0.8], [38, 4, 0.55], [47, 10, 0.9], [61, 5, 0.6], [72, 8, 0.7]]; // angle, width (degrees), strength
const MOTE_RISE = { min: 8, max: 26 }; // px per second

/** Sunbeams from beyond the upper left corner, slowly swaying and shimmering. */
export function addSunbeams(scene: Phaser.Scene, tint: number, alpha: number): Phaser.GameObjects.Image[] {
  const key = canvasTexture(scene, 'sunbeams', RAYS_SIZE, RAYS_SIZE, (c) => {
    c.globalCompositeOperation = 'lighter';
    for (const [angle, width, strength] of BEAMS) {
      // a few cones inside one another make the edges of a beam soft
      for (let k = 1; k <= 6; k++) {
        const half = ((width / 2) * k) / 6;
        c.fillStyle = radial(c, 0, 0, RAYS_SIZE, [[0, `rgba(255,255,255,${strength / 6})`], [0.5, `rgba(255,255,255,${strength / 14})`], [1, 'rgba(255,255,255,0)']]);
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, RAYS_SIZE, Phaser.Math.DegToRad(angle - half), Phaser.Math.DegToRad(angle + half));
        c.fill();
      }
    }
  });
  const reach = (Math.hypot(VIEW.right - VIEW.left, VIEW.bottom - VIEW.top) * 1.05) / RAYS_SIZE;
  return [0, 1].map((k) => {
    const beams = scene.add
      .image(VIEW.left - 60, VIEW.top - 80, key)
      .setOrigin(0, 0)
      .setScale(reach)
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(alpha * (k ? 0.35 : 1))
      .setRotation(k ? -0.05 : 0.03);
    stopWithIt(scene, beams);
    scene.tweens.add({ targets: beams, rotation: k ? 0.05 : -0.04, duration: 9000 + k * 4000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: beams, alpha: alpha * (k ? 0.9 : 0.45), duration: 4200 + k * 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return beams;
  });
}

/** Specks of dust glowing in the light: small ones, and a few big blurred ones close to the eye. */
export function addMotes(scene: Phaser.Scene, tint: number, count = 26, blend = Phaser.BlendModes.ADD): Phaser.GameObjects.Image[] {
  const key = glowTexture(scene);
  return Array.from({ length: count }, (_, i) => {
    const near = i % 6 === 0;
    const mote = scene.add.image(0, 0, key).setTint(tint).setBlendMode(blend).setAlpha(0);
    stopWithIt(scene, mote);
    const float = (first: boolean) => {
      const life = Phaser.Math.Between(5000, 10000);
      const x = Phaser.Math.FloatBetween(VIEW.left, VIEW.right);
      const y = Phaser.Math.FloatBetween(VIEW.top + 100, VIEW.bottom + 60);
      mote.setPosition(x, y).setScale(near ? Phaser.Math.FloatBetween(0.25, 0.5) : Phaser.Math.FloatBetween(0.05, 0.11));
      const peak = near ? Phaser.Math.FloatBetween(0.1, 0.2) : Phaser.Math.FloatBetween(0.5, 0.95);
      const delay = first ? Phaser.Math.Between(0, 2500) : 0;
      scene.tweens.add({ targets: mote, x: x + Phaser.Math.Between(-70, 110), y: y - (Phaser.Math.Between(MOTE_RISE.min, MOTE_RISE.max) * life) / 1000, duration: life, delay, ease: 'Sine.easeInOut', onComplete: () => float(false) });
      scene.tweens.add({ targets: mote, alpha: { from: 0, to: peak }, duration: life / 2, delay, yoyo: true, ease: 'Sine.easeInOut' });
    };
    float(true);
    return mote;
  });
}

/** Slightly darker corners, which draw the eye to the middle. */
export function addVignette(scene: Phaser.Scene, strength = 0.4): Phaser.GameObjects.Image {
  const key = canvasTexture(scene, 'vignette', 512, 512, (c) => {
    c.fillStyle = radial(c, 256, 256, 362, [[0, 'rgba(20,28,48,0)'], [1, 'rgba(20,28,48,1)']], 170);
    c.fillRect(0, 0, 512, 512);
  });
  return cover(scene, key, VIEW.top, VIEW.bottom).setAlpha(strength);
}

/** Vertical gradient across the whole width, between two heights: from transparent (top) to opaque, or the other way round. */
export function addFade(scene: Phaser.Scene, color: number, from: number, to: number, alpha: number, opaque: 'top' | 'bottom' | 'middle'): Phaser.GameObjects.Image {
  const key = canvasTexture(scene, `fade-${opaque}`, 4, 256, (c) => {
    const [on, off] = ['rgba(255,255,255,1)', 'rgba(255,255,255,0)'];
    c.fillStyle = linear(c, 0, 0, 0, 256, opaque === 'middle' ? [[0, off], [0.5, on], [1, off]] : opaque === 'top' ? [[0, on], [1, off]] : [[0, off], [1, on]]);
    c.fillRect(0, 0, 4, 256);
  });
  return cover(scene, key, from, to).setTint(color).setAlpha(alpha);
}

function cover(scene: Phaser.Scene, key: string, top: number, bottom: number): Phaser.GameObjects.Image {
  return scene.add.image(VIEW.left - 40, top, key).setOrigin(0).setDisplaySize(VIEW.right - VIEW.left + 80, bottom - top);
}

type Movable = Phaser.GameObjects.Components.Transform;

/** Layers that shift against the mouse (and sway a little by themselves), so the picture has depth. */
export class Parallax {
  private static look = { x: 0, y: 0 }; // where the eye is, -1..1; kept when a scene restarts
  private readonly layers: { target: Movable; reach: number; dx: number; dy: number }[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** `reach`: how many px the layer moves when the mouse is at the edge of the screen (more = closer). */
  add(target: Movable, reach: number): void {
    this.layers.push({ target, reach, dx: 0, dy: 0 });
  }

  update(time: number, deltaMs: number): void {
    const { width, height } = this.scene.scale;
    const p = this.scene.input.activePointer;
    const seen = p.moveTime > 0 && !p.wasTouch;
    const x = (seen ? Phaser.Math.Clamp((p.x / width) * 2 - 1, -1, 1) : 0) * 0.8 + Math.sin(time / 5200) * 0.2;
    const y = (seen ? Phaser.Math.Clamp((p.y / height) * 2 - 1, -1, 1) : 0) * 0.8 + Math.sin(time / 6900) * 0.2;
    const k = 1 - Math.exp(-Math.min(deltaMs, 100) / 260);
    const look = Parallax.look;
    look.x += (x - look.x) * k;
    look.y += (y - look.y) * k;
    for (const l of this.layers) {
      const dx = -look.x * l.reach;
      const dy = -look.y * l.reach * 0.5;
      l.target.x += dx - l.dx;
      l.target.y += dy - l.dy;
      l.dx = dx;
      l.dy = dy;
    }
  }
}

/** A gleam that runs over a picture every few seconds. */
export function addGleam(scene: Phaser.Scene, over: Phaser.GameObjects.Image, everyMs: number, firstMs: number, strength = 0.75): Phaser.GameObjects.Image {
  const shape = over.texture.getSourceImage() as HTMLCanvasElement;
  const { width: w, height: h } = shape;
  const key = `gleam-${over.texture.key}`;
  const texture = scene.textures.exists(key) ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture) : scene.textures.createCanvas(key, w, h)!;
  const c = texture.getContext();
  const gleam = scene.add.image(over.x, over.y, key).setOrigin(over.originX, over.originY).setDepth(over.depth).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
  scene.children.moveAbove(gleam, over);
  const band = h * 0.9;
  const run = { at: 0 };
  const paint = () => {
    const x = -band * 2 + run.at * (w + band * 3);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    c.setTransform(1, 0, -0.45, 1, h * 0.3, 0); // slanted
    c.fillStyle = linear(c, x, 0, x + band, 0, [[0, 'rgba(255,255,255,0)'], [0.45, `rgba(255,252,235,${strength})`], [0.6, `rgba(255,252,235,${strength * 0.4})`], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(x, 0, band, h);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(shape, 0, 0);
    texture.refresh();
    gleam.setPosition(over.x, over.y).setScale(over.scaleX, over.scaleY).setAlpha(over.alpha);
  };
  scene.tweens.add({
    targets: run,
    at: { from: 0, to: 1 },
    duration: 900,
    delay: firstMs,
    repeat: -1,
    repeatDelay: everyMs,
    ease: 'Sine.easeInOut',
    onStart: () => gleam.setVisible(true),
    onUpdate: paint,
  });
  return gleam;
}

/** A pulsing glow behind the main button. */
export function addPulse(scene: Phaser.Scene, x: number, y: number, w: number, h: number, tint: number): Phaser.GameObjects.Image {
  const glow = scene.add.image(x, y, glowTexture(scene)).setDisplaySize(w, h).setTint(tint).setAlpha(0.2);
  scene.tweens.add({ targets: glow, alpha: 0.5, scaleX: glow.scaleX * 1.05, scaleY: glow.scaleY * 1.08, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return glow;
}

/** Objects come up into place one group after another, when a screen opens. */
export function riseIn(scene: Phaser.Scene, objects: Phaser.GameObjects.GameObject[], delay: number, from = 46): void {
  for (const o of objects as (Phaser.GameObjects.Image & Phaser.GameObjects.GameObject)[]) {
    const { y, alpha } = o;
    o.y = y + from;
    scene.tweens.add({ targets: o, y, duration: 420, delay, ease: 'Cubic.easeOut' });
    if (typeof alpha !== 'number') continue; // a touch zone
    o.alpha = 0;
    scene.tweens.add({ targets: o, alpha, duration: 300, delay, ease: 'Sine.easeOut' });
  }
}

