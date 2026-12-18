import Phaser from 'phaser';

export interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  onClick: () => void;
  selected?: boolean;
  fontSize?: number;
  fill?: number; // overrides default fill
}

const FILL = 0xffffff;
const FILL_SELECTED = 0xa6e3c4;
const STROKE = 0x5b4b8a;
const TEXT = '#4a3d73';

/** Big touch-friendly rounded button (triggers on press for snappy touch response). */
export function createButton(scene: Phaser.Scene, o: ButtonOptions): void {
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    const fill = o.fill ?? (o.selected ? FILL_SELECTED : FILL);
    g.fillStyle(0x5b4b8a, 0.25).fillRoundedRect(o.x - o.width / 2, o.y - o.height / 2 + 6, o.width, o.height, 22);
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
  const text = scene.add
    .text(o.x, o.y, o.label, { fontFamily: 'sans-serif', fontSize: `${o.fontSize ?? 40}px`, color: TEXT, fontStyle: 'bold' })
    .setOrigin(0.5);
  const zone = scene.add.zone(o.x, o.y, o.width, o.height).setInteractive({ useHandCursor: true });
  zone.on('pointerdown', () => {
    draw(true);
    text.y = o.y + 4;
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
