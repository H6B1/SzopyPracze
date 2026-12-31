import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { addIcon, ICON } from './icons';
import { UI, UI_FONT } from './theme';

export interface StepperOptions {
  /** Center of the whole control. */
  x: number;
  y: number;
  width: number;
  height?: number;
  /** Label of each step; the current one stands between the arrows. */
  labels: string[];
  index: number;
  onChange: (index: number) => void;
  labelSize?: number;
}

const ARROW_W = 76;
const HIT_PAD = 6; // px of extra touch area around an arrow
const TAP_SLOP = 12; // px: a press that moves more is scrolling a list, not a tap
const OFF_ALPHA = 0.3; // an arrow with nothing more on its side

/**
 * An option with a few steps: an arrow on each side and the current step's name between them.
 * Steps change when the finger is lifted: a list can be scrolled from here, and browsers allow fullscreen only then.
 * Returns its game objects (to put them into a container) and the touch zones of the arrows.
 */
export function createStepper(scene: Phaser.Scene, o: StepperOptions): { objects: Phaser.GameObjects.GameObject[]; zones: Phaser.GameObjects.Zone[] } {
  const h = o.height ?? 60;
  let index = o.index;
  const label = scene.add.text(o.x, o.y, '', { fontFamily: UI_FONT, fontSize: `${o.labelSize ?? 30}px`, color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5);

  const arrows = ([-1, 1] as const).map((dir) => {
    const x = o.x + dir * (o.width / 2 - ARROW_W / 2);
    const g = scene.add.graphics();
    const icon = addIcon(scene, x, o.y, dir < 0 ? ICON.chevronLeft : ICON.chevronRight, 0.7);
    const zone = scene.add.zone(x, o.y, ARROW_W + 2 * HIT_PAD, h + 2 * HIT_PAD).setInteractive({ useHandCursor: true });
    const active = () => index + dir >= 0 && index + dir < o.labels.length;
    const draw = (pressed: boolean) => {
      const top = o.y - h / 2;
      const dy = pressed ? 4 : 0;
      g.clear();
      g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(x - ARROW_W / 2, top + 5, ARROW_W, h, 18);
      g.fillStyle(UI.button, 1).fillRoundedRect(x - ARROW_W / 2, top + dy, ARROW_W, h, 18);
      g.lineStyle(4, UI.ink, 1).strokeRoundedRect(x - ARROW_W / 2, top + dy, ARROW_W, h, 18);
      icon.setY(o.y + dy);
      g.setAlpha(active() ? 1 : OFF_ALPHA);
      icon.setAlpha(active() ? 1 : OFF_ALPHA);
    };
    let from: { x: number; y: number } | null = null; // where the press started
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!active()) return;
      from = { x: p.x, y: p.y };
      draw(true);
    });
    zone.on('pointerout', () => {
      from = null;
      draw(false);
    });
    zone.on('pointerup', (p: Phaser.Input.Pointer) => {
      const tapped = from && Math.hypot(p.x - from.x, p.y - from.y) < TAP_SLOP;
      from = null;
      if (tapped) {
        index += dir;
        audio.play('click');
      }
      refresh();
      if (tapped) o.onChange(index);
    });
    return { g, icon, zone, draw };
  });

  const refresh = () => {
    label.setText(o.labels[index]);
    label.setScale(Math.min(1, (o.width - 2 * ARROW_W - 16) / label.width)); // long names shrink to the room between the arrows
    for (const a of arrows) a.draw(false);
  };
  refresh();
  return { objects: [label, ...arrows.flatMap((a) => [a.g, a.icon, a.zone])], zones: arrows.map((a) => a.zone) };
}
