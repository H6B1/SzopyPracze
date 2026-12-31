import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { addIcon } from './icons';
import { buttonBox } from './box';
import { UI, UI_FONT } from './theme';

export interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  /** Icon texture (see ui/icons) shown instead of the label. */
  icon?: string;
  iconScale?: number;
  onClick: () => void;
  selected?: boolean;
  fontSize?: number;
  fill?: number; // overrides default fill
  depth?: number;
}

const HOVER_SCALE = 1.05; // a button under the mouse grows a little
const HOVER_MS = 120;
const TEXT = UI.inkCss;

/** Big touch-friendly rounded button (triggers on press for snappy touch response). Returns its background. */
export function createButton(scene: Phaser.Scene, o: ButtonOptions): Phaser.GameObjects.Image {
  const box = buttonBox(scene, o.x, o.y, o.width, o.height, 22, 5);
  const draw = (pressed: boolean) => box.draw(o.fill ?? (o.selected ? UI.buttonSelected : UI.button), pressed); // read at draw time: the mode theme can change
  const depth = o.depth ?? 0;
  box.image.setDepth(depth);
  draw(false);
  // content moves down with the button when pressed
  const text: Phaser.GameObjects.Image | Phaser.GameObjects.Text = o.icon
    ? addIcon(scene, o.x, o.y, o.icon, o.iconScale)
    : scene.add.text(o.x, o.y, o.label, { fontFamily: UI_FONT, fontSize: `${o.fontSize ?? 40}px`, color: TEXT, fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
  text.setDepth(depth);
  const zone = scene.add.zone(o.x, o.y, o.width, o.height).setDepth(depth).setInteractive({ useHandCursor: true });
  zone.on('pointerdown', () => {
    draw(true);
    text.y = o.y + 4;
    audio.play('click');
    o.onClick();
  });
  zone.on('pointerup', () => {
    draw(false);
    text.y = o.y;
  });
  const [boxScale, textScale] = [box.image.scale, text.scale];
  const grow = (k: number) => {
    scene.tweens.add({ targets: box.image, scale: boxScale * k, duration: HOVER_MS, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: text, scale: textScale * k, duration: HOVER_MS, ease: 'Sine.easeOut' });
  };
  zone.on('pointerover', (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) grow(HOVER_SCALE);
  });
  zone.on('pointerout', () => {
    if (box.image.scale !== boxScale) grow(1);
    draw(false);
    text.y = o.y;
  });
  return box.image;
}
