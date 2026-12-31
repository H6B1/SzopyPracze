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
