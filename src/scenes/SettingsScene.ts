import Phaser from 'phaser';
import { AVAILABLE_LANGUAGES, FPS_OPTIONS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { saveSession, session, touchOnly } from '../core/session';
import { getLanguage, setLanguage, t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { audio } from '../audio/AudioEngine';
import { createButton } from '../ui/Button';
import { createStepper } from '../ui/Stepper';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
import { drawPanel } from '../ui/box';
import { UI, UI_FONT } from '../ui/theme';

interface SettingsData {
  from: string; // key of the paused scene underneath
}

const FONT = UI_FONT;
const DARK = UI.inkCss;
const PANEL_W = 900;
const PAD = 60; // inner horizontal padding of the panel
const ROW_H = 80;
const FIRST_ROW = 160; // relative to the panel top
const LABEL_FONT = 34;
const CONTROL_W = 380;
const CONTROL_X = GAME_WIDTH / 2 + PANEL_W / 2 - PAD - CONTROL_W / 2; // the controls end at the right padding

/** Settings overlay launched over any scene (which stays paused underneath). */
export class SettingsScene extends Phaser.Scene {
  private from = 'Menu';

  constructor() {
    super('Settings');
  }

  init(data: SettingsData): void {
    this.from = data.from;
  }

  create(): void {
    const inGame = this.from === 'Game';
    const cx = GAME_WIDTH / 2;
    const canFullscreen = this.sys.game.device.fullscreen.available;
    const withKeys = !touchOnly || session.players.some((p) => p.controls === 'keyboard');
    const rows = 5 + (canFullscreen ? 1 : 0) + (withKeys ? 1 : 0);
    const buttonsAt = FIRST_ROW + (rows - 1) * ROW_H + 120;
    const panelH = buttonsAt + 85;
    const fit = () => centerDesign(this, { w: PANEL_W + 40, h: panelH + 30 });
    fit();
    onViewChange(this, fit);
    const top = (GAME_HEIGHT - panelH) / 2;
    const buttonsY = top + buttonsAt;
    // in game the two bottom buttons sit side by side, otherwise Close is centered
    const closeX = inGame ? cx + 200 : cx;

    // dim the paused scene and swallow clicks outside the panel
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();

    const g = this.add.graphics();
    drawPanel(g, cx - PANEL_W / 2, top, PANEL_W, panelH, 30, UI.panel);

    this.add
      .text(cx, top + 68, t('settings.title'), { fontFamily: FONT, fontSize: '50px', color: UI.titleCss, fontStyle: 'bold' })
      .setOrigin(0.5);

    const left = cx - PANEL_W / 2 + PAD;
    let nextY = top + FIRST_ROW;
    const rowLabel = (label: string): number => {
      const y = nextY;
      nextY += ROW_H;
      this.add.text(left, y, label, { fontFamily: FONT, fontSize: `${LABEL_FONT}px`, color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
      return y;
    };
    const row = (label: string, options: { label: string; selected: boolean; apply: () => void }[]) => {
      createStepper(this, {
        x: CONTROL_X,
        y: rowLabel(label),
        width: CONTROL_W,
        labels: options.map((o) => o.label),
        index: Math.max(0, options.findIndex((o) => o.selected)),
        onChange: (i) => {
          options[i].apply();
          saveSession();
        },
      });
    };
    const onOff = (current: boolean, set: (on: boolean) => void) =>
      [false, true].map((on) => ({ label: t(on ? 'settings.on' : 'settings.off'), selected: current === on, apply: () => set(on) }));

    // language: the scene underneath is rebuilt in the new language (except a running game)
    row(
      t('menu.language'),
      AVAILABLE_LANGUAGES.map((lang) => ({
        label: t(`lang.${lang}` as TranslationKey),
        selected: getLanguage() === lang,
        apply: () => {
          if (getLanguage() === lang) return;
          setLanguage(lang);
          if (!inGame) this.scene.get(this.from).scene.restart();
          this.scene.restart({ from: this.from });
        },
      })),
    );
    row(
      t('menu.fps'),
      FPS_OPTIONS.map((n) => ({
        label: `${n} FPS`,
        selected: session.fps === n,
        apply: () => {
          session.fps = n;
          this.game.loop.targetFps = n; // applies immediately
        },
      })),
    );
    row(t('settings.music'), onOff(session.musicOn, (on) => {
      session.musicOn = on;
      audio.setMusic(on);
    }));
    row(t('settings.sounds'), onOff(session.soundsOn, (on) => {
      session.soundsOn = on;
      audio.setSounds(on);
    }));
    createButton(this, {
      x: CONTROL_X,
      y: rowLabel(t('settings.tutorial')),
      width: CONTROL_W,
      height: 60,
      label: t('settings.tutorialShow'),
      fontSize: 30,
      onClick: () => this.scene.start('Tutorial', { from: this.from }),
    });
    if (canFullscreen) {
      row(t('settings.fullscreen'), onOff(this.scale.isFullscreen, (on) => {
        if (on) this.scale.startFullscreen();
        else this.scale.stopFullscreen();
      }));
    }

    if (withKeys) {
      createButton(this, {
        x: CONTROL_X,
        y: rowLabel(t('settings.keys')),
        width: CONTROL_W,
        height: 60,
        label: t('settings.keysChange'),
        fontSize: 30,
        onClick: () => this.scene.start('Keys', { from: this.from }),
      });
    }

    if (inGame) {
      createButton(this, {
        x: cx - 200,
        y: buttonsY,
        width: 360,
        height: 80,
        label: t('settings.toMenu'),
        fontSize: 34,
        onClick: () => {
          this.scene.stop(this.from);
          this.scene.start('Menu');
        },
      });
    }

    createButton(this, {
      x: closeX,
      y: buttonsY,
      width: 360,
      height: 80,
      label: t('settings.close'),
      fontSize: 34,
      fill: UI.accent,
      onClick: () => this.close(),
    });

    this.input.keyboard?.on('keydown-ESC', () => this.close());
  }

  private close(): void {
    this.scene.resume(this.from);
    this.scene.stop();
  }
}
