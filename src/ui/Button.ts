import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { addIcon } from './icons';
import { UI, UI_FONT } from './theme';

export interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  /** Icon texture (see ui/icons) shown instead of the label. */
  icon?: string;
  onClick: () => void;
  selected?: boolean;
  fontSize?: number;
  fill?: number; // overrides default fill
  depth?: number;
}

const STROKE = UI.ink;
const TEXT = UI.inkCss;

/** Big touch-friendly rounded button (triggers on press for snappy touch response). */
export function createButton(scene: Phaser.Scene, o: ButtonOptions): void {
  const depth = o.depth ?? 0;
  const g = scene.add.graphics().setDepth(depth);
  const draw = (pressed: boolean) => {
    g.clear();
    const fill = o.fill ?? (o.selected ? UI.buttonSelected : UI.button); // read at draw time: the mode theme can change
    g.fillStyle(STROKE, UI.shadowAlpha).fillRoundedRect(o.x - o.width / 2, o.y - o.height / 2 + 6, o.width, o.height, 22);
    g.fillStyle(fill, 1).fillRoundedRect(
      o.x - o.width / 2,
      o.y - o.height / 2 + (pressed ? 4 : 0),
      o.width,
      o.height,
      22,
    );
    g.lineStyle(5, STROKE, 1).strokeRoundedRect(
      o.x - o.width / 2,
      o.y - o.height / 2 + (pressed ? 4 : 0),
      o.width,
      o.height,
      22,
    );
  };
  draw(false);
  // content moves down with the button when pressed
  const text: Phaser.GameObjects.Image | Phaser.GameObjects.Text = o.icon
    ? addIcon(scene, o.x, o.y, o.icon)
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
  zone.on('pointerout', () => {
    draw(false);
    text.y = o.y;
  });
}
