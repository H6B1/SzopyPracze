import Phaser from 'phaser';
import type { KeyAction } from '../core/keys';
import { session } from '../core/session';
import { t } from '../i18n';
import { addIcon, ICON, KEYCAP_H, KEYCAP_MID_W, KEYCAP_W, KEYCAP_WIDE_W } from './icons';
import { UI, UI_FONT } from './theme';

const GAP = 6;
const ARROW_ANGLE: Record<string, number> = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: -90 };
const SIGNS: Record<string, string> = {
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', Semicolon: ';', Quote: "'",
  Backquote: '`', Comma: ',', Period: '.', Slash: '/',
};
const NUMPAD_SIGNS: Record<string, string> = { Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.', Comma: ',', Equal: '=' };

/** What is written on a key. */
function keyLabel(code: string): string {
  if (code === 'Space') return t('key.space');
  if (code === 'Enter') return t('key.enter');
  if (code === 'ShiftLeft') return t('key.shiftLeft');
  if (code === 'ShiftRight') return t('key.shiftRight');
  if (code.startsWith('Numpad')) {
    const key = code.slice('Numpad'.length);
    return `Num ${NUMPAD_SIGNS[key] ?? key}`;
  }
  return SIGNS[code] ?? code.replace(/^(Key|Digit)/, '');
}

/**
 * A drawn keycap centered at (x, y), as wide as its label needs (or always `wide`).
 * Arrow keys get an SVG arrow (system arrow characters look different, or like emoji, on some devices).
 */
export function createKeycap(scene: Phaser.Scene, x: number, y: number, code: string, wide = false): { w: number; objects: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] } {
  const arrow = code in ARROW_ANGLE;
  const label = arrow ? '' : keyLabel(code);
  const short = label.length <= 1;
  const [w, icon] = wide || (!short && !/^Num .$/.test(label)) ? [KEYCAP_WIDE_W, ICON.keycapWide] : short ? [KEYCAP_W, ICON.keycap] : [KEYCAP_MID_W, ICON.keycapMid];
  const cap = addIcon(scene, x, y, icon);
  if (arrow) return { w, objects: [cap, addIcon(scene, x, y - 2, ICON.arrowUp).setAngle(ARROW_ANGLE[code])] };
  const text = scene.add.text(x, y - 2, label, { fontFamily: UI_FONT, fontSize: `${short ? 24 : 20}px`, color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5);
  text.setScale(Math.min(1, (w - 12) / text.width)); // long names shrink to the cap
  return { w, objects: [cap, text] };
}

/** Makes the keys of a hint clickable; the `waiting` one is highlighted. */
export interface KeyHintEdit {
  waiting?: KeyAction;
  onPick: (action: KeyAction) => void;
}
const ROW: KeyAction[] = ['up', 'left', 'down', 'right'];

/** A row of drawn keycaps showing a player's keys: the four directions, "+", and the action key. At most `maxW` wide. */
export function createKeyHint(scene: Phaser.Scene, x: number, y: number, playerIndex: number, scale = 1, maxW = Infinity, edit?: KeyHintEdit): Phaser.GameObjects.Container {
  const b = session.keys[playerIndex];
  const plus = scene.add
    .text(0, -2, '+', { fontFamily: UI_FONT, fontSize: '28px', color: '#ffffff', fontStyle: 'bold', stroke: UI.inkCss, strokeThickness: 5 })
    .setOrigin(0.5);
  const cap = (action: KeyAction): { w: number; objects: (Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Zone)[] } => {
    const { w, objects } = createKeycap(scene, 0, 0, b[action]);
    if (!edit) return { w, objects };
    const waiting = edit.waiting === action;
    const face = objects[0] as Phaser.GameObjects.Image;
    if (waiting) face.setTint(UI.accent);
    // the touch area fills the gaps between the keys
    const zone = scene.add.zone(0, 0, w + GAP, KEYCAP_H + 10).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => edit.onPick(action));
    zone.on('pointerover', () => face.setTint(waiting ? UI.accent : UI.buttonSelected));
    zone.on('pointerout', () => (waiting ? face.setTint(UI.accent) : face.clearTint()));
    return { w, objects: [...objects, zone] };
  };
  const parts = [...ROW.map(cap), { w: 22, objects: [plus] }, cap('action')];

  const total = parts.reduce((sum, p) => sum + p.w, 0) + GAP * (parts.length - 1);
  let cursor = -total / 2;
  for (const p of parts) {
    for (const o of p.objects) o.setX(cursor + p.w / 2);
    cursor += p.w + GAP;
  }
  return scene.add.container(x, y, parts.flatMap((p) => p.objects)).setScale(Math.min(scale, maxW / total));
}
