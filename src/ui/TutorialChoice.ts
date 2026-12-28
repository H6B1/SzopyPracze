import Phaser from 'phaser';
import type { ControlScheme } from '../core/session';
import type { PlayerCommands } from '../game/PlayerInput';
import { TEX } from '../game/textures';
import { audio } from '../audio/AudioEngine';
import { t } from '../i18n';
import type { GameLayout } from '../scene/gameLayout';
import { UI, UI_FONT } from './theme';

const DEPTH = 2100;
const W = 800;
const H = 290;
const BUTTON_W = 350;
const BUTTON_H = 100;
const BUTTON_X = 190; // from the middle
const BUTTON_Y = 70;
const SCALE = 1.15; // times the HUD scale

/** The first player and how they play; the others only watch. */
export interface Chooser {
  raccoon: number;
  controls: ControlScheme;
  /** Whether there are other players. */
  shared: boolean;
}

/** Before a match: play with the tutorial or skip it. Only the first player decides, with their own controls or by pressing a button. */
export class TutorialChoice {
  /** Set once decided. */
  result: boolean | null = null;
  private readonly box: Phaser.GameObjects.Container;
  private readonly buttons: Phaser.GameObjects.Graphics;

  /** `tutorial`: which button is selected (changes with left / right). */
  constructor(scene: Phaser.Scene, { w, h, hud }: GameLayout, chooser: Chooser, public tutorial: boolean) {
    const text = (x: number, y: number, size: number, value: string, color: string = UI.inkCss) =>
      scene.add.text(x, y, value, { fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5);
    const g = scene.add.graphics();
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(-W / 2, -H / 2 + 8, W, H, 30);
    g.fillStyle(UI.panel, 0.98).fillRoundedRect(-W / 2, -H / 2, W, H, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(-W / 2, -H / 2, W, H, 30);
    const face = scene.add.image(-W / 2 + 80, -10, TEX.raccoon(chooser.raccoon)).setOrigin(0.5, 1).setScale(0.8);
    this.buttons = scene.add.graphics();
    const button = (x: number, tutorial: boolean, label: string) => {
      const zone = scene.add.zone(x, BUTTON_Y, BUTTON_W, BUTTON_H).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (chooser.shared && chooser.controls === 'keyboard' && p.wasTouch) return; // somebody else's finger
        this.choose(tutorial);
      });
      return [text(x, BUTTON_Y, 36, label), zone];
    };
    this.box = scene.add
      .container(w / 2, h * 0.45, [
        g,
        face,
        text(40, chooser.shared ? -95 : -75, 46, t('tutorial.title'), UI.titleCss),
        ...(chooser.shared ? [text(40, -40, 30, t('tutorial.decides'))] : []),
        this.buttons,
        ...button(-BUTTON_X, true, t('tutorial.show')),
        ...button(BUTTON_X, false, t('tutorial.skip')),
      ])
      .setScale(Math.min(hud * SCALE, (w - 40) / W))
      .setDepth(DEPTH);
    this.draw();
  }

  /** The first player's controls: left / right select, the action decides. */
  input({ move, action }: PlayerCommands): void {
    const tutorial = move === 'left' ? true : move === 'right' ? false : this.tutorial;
    if (tutorial !== this.tutorial) {
      this.tutorial = tutorial;
      audio.play('step');
      this.draw();
    }
    if (action) this.choose(this.tutorial);
  }

  private choose(tutorial: boolean): void {
    if (this.result !== null) return;
    this.result = tutorial;
    audio.play('click');
  }

  private draw(): void {
    this.buttons.clear();
    for (const tutorial of [true, false]) {
      const x = (tutorial ? -BUTTON_X : BUTTON_X) - BUTTON_W / 2;
      const y = BUTTON_Y - BUTTON_H / 2;
      const on = tutorial === this.tutorial;
      this.buttons.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(x, y + 6, BUTTON_W, BUTTON_H, 22);
      this.buttons.fillStyle(on ? UI.accent : UI.button, 1).fillRoundedRect(x, y, BUTTON_W, BUTTON_H, 22);
      this.buttons.lineStyle(on ? 8 : 4, UI.ink, 1).strokeRoundedRect(x, y, BUTTON_W, BUTTON_H, 22);
    }
  }

  destroy(): void {
    this.box.destroy();
  }
}
