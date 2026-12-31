import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, MAX_PLAYERS } from '../config';
import { assignKey, defaultKeys, isKeyAllowed, KEY_ACTIONS, type KeyAction } from '../core/keys';
import { saveSession, session } from '../core/session';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { createButton } from '../ui/Button';
import { createKeycap } from '../ui/keyHint';
import { UI, UI_FONT } from '../ui/theme';

interface KeysData {
  from: string; // key of the paused scene underneath
  direct?: boolean; // opened right from that scene, not from the settings
  picked?: { player: number; action: KeyAction }; // waiting for its new key
  message?: TranslationKey;
  changed?: boolean;
}

const PANEL_W = 1560;
const PANEL_H = 900;
const COLUMN_W = 490;
const ROW_H = 92;
const CAP_SCALE = 1.35;

/** Key selector, opened from the menu or the settings: press a key on the screen, then its replacement on the keyboard. */
export class KeysScene extends Phaser.Scene {
  private from = 'Menu';
  private direct = false;
  private picked?: KeysData['picked'];
  private message?: TranslationKey;
  private changed = false;

  constructor() {
    super('Keys');
  }

  init(data: KeysData): void {
    this.from = data.from;
    this.direct = data.direct ?? false;
    this.picked = data.picked;
    this.message = data.message;
    this.changed = data.changed ?? false;
  }

  create(): void {
    // a language change restarts the scene underneath: it must not react to the keys pressed here
    if (this.scene.isActive(this.from)) this.scene.pause(this.from);
    const fit = () => centerDesign(this, { w: PANEL_W + 40, h: PANEL_H + 30 });
    fit();
    onViewChange(this, fit);
    const cx = GAME_WIDTH / 2;
    const top = (GAME_HEIGHT - PANEL_H) / 2;

    // dim the scene underneath and swallow clicks outside the panel
    this.add.rectangle(cx, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 30);
    this.label(cx, top + 62, 56, t('keys.title'), UI.titleCss);
    this.label(cx, top + 130, 32, t(this.message ?? (this.picked ? 'keys.press' : 'keys.pick')));

    for (let player = 0; player < MAX_PLAYERS; player++) this.drawPlayer(player, cx + (player - 1) * COLUMN_W, top + 205);

    createButton(this, {
      x: cx - 230, y: top + PANEL_H - 75, width: 420, height: 90, label: t('keys.reset'), fontSize: 36,
      onClick: () => {
        session.keys = defaultKeys();
        saveSession();
        this.show({ changed: true });
      },
    });
    createButton(this, {
      x: cx + 230, y: top + PANEL_H - 75, width: 420, height: 90, label: t('settings.close'), fontSize: 40, fill: UI.accent,
      onClick: () => this.close(),
    });

    window.addEventListener('keydown', this.onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', this.onKeyDown));
  }

  private label(x: number, y: number, size: number, text: string, color: string = UI.inkCss): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, { fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5);
  }

  private drawPlayer(player: number, x: number, top: number): void {
    this.label(x, top, 42, t('menu.player', { n: player + 1 }));
    KEY_ACTIONS.forEach((action, i) => {
      const y = top + 80 + i * ROW_H;
      const waiting = this.picked?.player === player && this.picked.action === action;
      this.label(x - 210, y, 34, t(`keys.${action}`)).setOrigin(0, 0.5);
      createButton(this, {
        x: x + 90, y, width: 240, height: 76, label: waiting ? '...' : '', fontSize: 44, fill: waiting ? UI.accent : undefined,
        onClick: () => this.show({ picked: waiting ? undefined : { player, action } }),
      });
      if (!waiting) this.add.container(x + 90, y, createKeycap(this, 0, 0, session.keys[player][action]).objects).setScale(CAP_SCALE);
    });
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (this.picked) this.show({});
      else this.close();
      return;
    }
    if (!this.picked) return;
    e.preventDefault();
    if (!isKeyAllowed(e.code)) {
      this.show({ picked: this.picked, message: 'keys.refused' });
      return;
    }
    const swapped = assignKey(session.keys, this.picked.player, this.picked.action, e.code);
    saveSession();
    audio.play('click');
    this.show({ message: swapped ? 'keys.swapped' : undefined, changed: true });
  };

  /** Draws the screen again in a new state. */
  private show(state: Omit<KeysData, 'from' | 'direct'>): void {
    this.scene.restart({ from: this.from, direct: this.direct, picked: state.picked, message: state.message, changed: this.changed || state.changed });
  }

  /** Back to where it was opened from; the menu underneath is redrawn with the new keys (a running game does it on its own). */
  private close(): void {
    const redraw = this.changed && this.from !== 'Game';
    if (redraw) this.scene.get(this.from).scene.restart();
    if (!this.direct) {
      this.scene.start('Settings', { from: this.from });
      return;
    }
    if (!redraw) this.scene.resume(this.from);
    this.scene.stop();
  }
}
