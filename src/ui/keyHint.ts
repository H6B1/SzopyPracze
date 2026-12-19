import Phaser from 'phaser';
import { KEY_BINDINGS } from '../config';
import { t } from '../i18n';
import { addIcon, ICON, KEYCAP_W, KEYCAP_WIDE_W } from './icons';
import { UI, UI_FONT } from './theme';

const GAP = 6;
const ARROW_ANGLE: Record<string, number> = { UP: 0, RIGHT: 90, DOWN: 180, LEFT: -90 };
const WIDE_LABEL: Record<string, () => string> = { SPACE: () => t('key.space'), ENTER: () => t('key.enter') };

/**
 * A row of drawn keycaps showing a player's keys: the four directions, "+", and the action key.
 * Arrow keys get an SVG arrow (system arrow characters look different, or like emoji, on some devices).
 */
export function createKeyHint(scene: Phaser.Scene, x: number, y: number, playerIndex: number, scale = 1): Phaser.GameObjects.Container {
  const b = KEY_BINDINGS[playerIndex];
  const keys: string[] = [b.up, b.left, b.down, b.right];
  const parts: { w: number; make: (cx: number) => Phaser.GameObjects.GameObject[] }[] = [];
  const style = (size: number) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color: UI.inkCss, fontStyle: 'bold' });

  const key = (name: string) => {
    const wide = name in WIDE_LABEL;
    const w = wide ? KEYCAP_WIDE_W : KEYCAP_W;
    parts.push({
      w,
      make: (cx) => {
        const cap = addIcon(scene, cx, 0, wide ? ICON.keycapWide : ICON.keycap);
        if (name in ARROW_ANGLE) return [cap, addIcon(scene, cx, -2, ICON.arrowUp).setAngle(ARROW_ANGLE[name])];
        const label = wide ? WIDE_LABEL[name]() : name;
        return [cap, scene.add.text(cx, -2, label, style(wide ? 20 : 24)).setOrigin(0.5)];
      },
    });
  };
  keys.forEach(key);
  parts.push({ w: 22, make: (cx) => [scene.add.text(cx, -2, '+', { ...style(28), color: '#ffffff', stroke: UI.inkCss, strokeThickness: 5 }).setOrigin(0.5)] });
  key(b.action);

  const total = parts.reduce((sum, p) => sum + p.w, 0) + GAP * (parts.length - 1);
  let cursor = -total / 2;
  const children: Phaser.GameObjects.GameObject[] = [];
  for (const p of parts) {
    children.push(...p.make(cursor + p.w / 2));
    cursor += p.w + GAP;
  }
  return scene.add.container(x, y, children).setScale(scale);
}
