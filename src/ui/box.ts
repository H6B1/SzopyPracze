import Phaser from 'phaser';
import { boxTexture } from '../art/paint';
import { UI } from './theme';

const SHARPNESS = 2; // buttons also stand in small windows that are enlarged on phones

/** Background of a button: call it to (re)draw it, e.g. pressed or in another color. */
export function buttonBox(scene: Phaser.Scene, x: number, y: number, w: number, h: number, radius: number, border: number): { image: Phaser.GameObjects.Image; draw: (fill: number, pressed: boolean) => void } {
  const image = scene.add.image(x, y, '__DEFAULT').setScale(1 / SHARPNESS);
  const draw = (fill: number, pressed: boolean) => {
    const drop = pressed ? 2 : 6;
    image.setTexture(boxTexture(scene, { w, h, radius, fill, ink: UI.ink, border, drop, blur: 5, sharpness: SHARPNESS })).setY(y + (pressed ? 4 : 0));
  };
  return { image, draw };
}

/** Card behind a group of options. */
export function addCard(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  return scene.add
    .image(x + w / 2, y + h / 2, boxTexture(scene, { w, h, radius: 30, fill: UI.panel, ink: UI.ink, border: 5, drop: 12, blur: 22, sharpness: 1 }))
    .setAlpha(0.96);
}

const STEPS = 7;

/** The same look for a panel drawn with Graphics (its size changes with the text): light on top, a little shade below. */
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, radius: number, fill: number, o: { drop?: number; alpha?: number; border?: number } = {}): void {
  const { drop = 0, alpha = 0.97, border = 5 } = o;
  if (drop) g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(x, y + drop, w, h, radius);
  g.fillStyle(fill, alpha).fillRoundedRect(x, y, w, h, radius);
  for (let k = 0; k < STEPS; k++) {
    const part = Phaser.Math.Linear(h * 0.62, radius, k / (STEPS - 1));
    g.fillStyle(0xffffff, 0.05).fillRoundedRect(x, y, w, part, { tl: radius, tr: radius, bl: 0, br: 0 });
    g.fillStyle(UI.ink, 0.012).fillRoundedRect(x, y + h - part, w, part, { tl: 0, tr: 0, bl: radius, br: radius });
  }
  g.lineStyle(border, UI.ink, 1).strokeRoundedRect(x, y, w, h, radius);
}
