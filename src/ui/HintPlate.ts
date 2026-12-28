import Phaser from 'phaser';
import { KEY_BINDINGS, TOUCH_ACTION_SIZE } from '../config';
import { COOP_TEX } from '../game/coopTextures';
import { TEX } from '../game/textures';
import { t } from '../i18n';
import { HINT_H, type ControlSpot } from '../scene/gameLayout';
import { addIcon, ICON, KEYCAP_WIDE_W } from './icons';
import { UI, UI_FONT } from './theme';

const DEPTH = 1450;
const PAD = 20;
const GAP = 14;
const FONT = 32;

/** `go`: walk to the arrow; `press`: standing right, press the action; `wait`: nothing to do yet. */
export type HintMood = 'go' | 'press' | 'wait';

/** One player's instruction: what to do now in plain words, with the action key (or button) once the raccoon is in place. */
export class HintPlate {
  private readonly box: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private readonly signs: Record<HintMood, Phaser.GameObjects.Container>;
  private readonly signW: Record<HintMood, number>;
  private shown = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly spot: ControlSpot,
    private readonly scale: number,
    player: number,
    private readonly color: number,
  ) {
    this.bg = scene.add.graphics();
    this.text = scene.add.text(0, 0, '', { fontFamily: UI_FONT, fontSize: `${FONT}px`, color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0, 0.5);
    const arrow = scene.add.image(0, 0, COOP_TEX.arrow).setTint(color).setScale(0.68);
    const keys = spot.scheme === 'keyboard';
    const key = KEY_BINDINGS[player].action;
    const label = key === 'SPACE' ? t('key.space') : key === 'ENTER' ? t('key.enter') : key;
    const press = keys
      ? [addIcon(scene, 0, 1, ICON.keycapWide), scene.add.text(0, -2, label, { fontFamily: UI_FONT, fontSize: '22px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5)]
      : [scene.add.image(0, 0, TEX.padAction).setScale(54 / TOUCH_ACTION_SIZE)];
    const dots = [-13, 0, 13].map((x) => scene.add.circle(x, 0, 5, UI.ink, 0.6));
    this.signs = { go: scene.add.container(0, 0, [arrow]), press: scene.add.container(0, 0, press), wait: scene.add.container(0, 0, dots) };
    this.signW = { go: 40, press: keys ? KEYCAP_WIDE_W : 54, wait: 40 };
    this.box = scene.add.container(spot.hint.x, spot.hint.y, [this.bg, ...Object.values(this.signs), this.text]).setScale(scale).setDepth(DEPTH).setVisible(false);
  }

  show(message: string, mood: HintMood): void {
    const key = `${mood}|${message}`;
    if (key === this.shown) return;
    this.shown = key;
    this.box.setVisible(true);
    for (const [m, sign] of Object.entries(this.signs)) sign.setVisible(m === mood);
    this.text.setText(message);
    const w = this.text.width + this.signW[mood] + GAP + 2 * PAD;
    const left = -w / 2 + PAD;
    this.signs[mood].setX(left + this.signW[mood] / 2);
    this.text.setX(left + this.signW[mood] + GAP);
    this.bg.clear();
    this.bg.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(-w / 2, -HINT_H / 2 + 5, w, HINT_H, 22);
    this.bg.fillStyle(mood === 'press' ? UI.accent : UI.panel, 0.97).fillRoundedRect(-w / 2, -HINT_H / 2, w, HINT_H, 22);
    this.bg.lineStyle(5, UI.ink, 1).strokeRoundedRect(-w / 2, -HINT_H / 2, w, HINT_H, 22);
    this.bg.lineStyle(4, this.color, 1).strokeRoundedRect(-w / 2 + 5, -HINT_H / 2 + 5, w - 10, HINT_H - 10, 17); // whose it is
    // long texts shrink to the room this player has
    const fit = Math.min(this.scale, this.spot.hint.maxW / w);
    this.scene.tweens.killTweensOf(this.box);
    this.box.setScale(fit).setX(this.spot.hint.x);
    this.scene.tweens.add({ targets: this.box, scale: fit * 1.06, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = '';
    this.scene.tweens.killTweensOf(this.box);
    this.box.setVisible(false);
  }

  /** The action did nothing here: shake, so the player looks at the instruction. */
  nudge(): void {
    if (!this.shown || this.scene.tweens.isTweening(this.box)) return;
    this.scene.tweens.add({ targets: this.box, x: this.spot.hint.x + 12, duration: 55, yoyo: true, repeat: 2, onComplete: () => this.box.setX(this.spot.hint.x) });
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.box);
    this.box.destroy();
  }
}
