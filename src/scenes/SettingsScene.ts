import Phaser from 'phaser';
import { AVAILABLE_LANGUAGES, FPS_OPTIONS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { saveSession, session, touchOnly } from '../core/session';
import { getLanguage, setLanguage, t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { audio } from '../audio/AudioEngine';
import { createButton } from '../ui/Button';
import { createStepSlider } from '../ui/StepSlider';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
import { UI, UI_FONT } from '../ui/theme';

interface SettingsData {
  from: string; // key of the paused scene underneath
}

const FONT = UI_FONT;
const DARK = UI.inkCss;
const PANEL_W = 1000;
const PAD = 70; // inner horizontal padding of the panel
const SLIDER_X = GAME_WIDTH / 2 - 10; // sliders start right of the labels
const SLIDER_W = 180;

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
    const panelH = 730 + (canFullscreen ? 100 : 0) + (withKeys ? 100 : 0);
    const fit = () => centerDesign(this, { w: PANEL_W + 40, h: panelH + 30 });
    fit();
    onViewChange(this, fit);
    const top = (GAME_HEIGHT - panelH) / 2;
    const buttonsY = top + panelH - 85;
    // in game the two bottom buttons sit side by side, otherwise Close is centered
    const closeX = inGame ? cx + 200 : cx;

    // dim the paused scene and swallow clicks outside the panel
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();

    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);

    this.add
      .text(cx, top + 70, t('settings.title'), { fontFamily: FONT, fontSize: '60px', color: UI.titleCss, fontStyle: 'bold' })
      .setOrigin(0.5);

    const left = cx - PANEL_W / 2 + PAD;
    const row = (
      y: number,
      label: string,
      options: { label: string; selected: boolean; apply: () => void }[],
      commitOnRelease = false,
    ) => {
      this.add.text(left, y, label, { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
      createStepSlider(this, {
        x: SLIDER_X,
        y,
        width: SLIDER_W,
        labels: options.map((o) => o.label),
        index: Math.max(0, options.findIndex((o) => o.selected)),
        labelSize: 36,
        commitOnRelease,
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
      top + 190,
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
      true,
    );
    row(
      top + 290,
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
    row(top + 390, t('settings.music'), onOff(session.musicOn, (on) => {
      session.musicOn = on;
      audio.setMusic(on);
    }));
    row(top + 490, t('settings.sounds'), onOff(session.soundsOn, (on) => {
      session.soundsOn = on;
      audio.setSounds(on);
    }));
    if (canFullscreen) {
      // applied on release: browsers only allow fullscreen from a direct user gesture
      row(top + 590, t('settings.fullscreen'), onOff(this.scale.isFullscreen, (on) => {
        if (on) this.scale.startFullscreen();
        else this.scale.stopFullscreen();
      }), true);
    }

    if (withKeys) {
      const y = top + (canFullscreen ? 690 : 590);
      this.add.text(left, y, t('settings.keys'), { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
      createButton(this, {
        x: SLIDER_X + SLIDER_W / 2 + 60,
        y,
        width: 300,
        height: 72,
        label: t('settings.keysChange'),
        fontSize: 36,
        onClick: () => this.scene.start('Keys', { from: this.from }),
      });
    }

    if (inGame) {
      createButton(this, {
        x: cx - 200,
        y: buttonsY,
        width: 360,
        height: 90,
        label: t('settings.toMenu'),
        fontSize: 40,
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
      height: 90,
      label: t('settings.close'),
      fontSize: 40,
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
