import Phaser from 'phaser';
import { FPS_OPTIONS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { saveSession, session } from '../core/session';
import { t } from '../i18n';
import { audio } from '../audio/AudioEngine';
import { createButton } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';

interface SettingsData {
  from: string; // key of the paused scene underneath
}

const FONT = UI_FONT;
const DARK = UI.inkCss;
const PANEL_W = 1000;
const PAD = 70; // inner horizontal padding of the panel
const OPTION_W = 200;
const OPTION_GAP = 30;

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
    const inGame = this.from !== 'Menu';
    const panelH = inGame ? 760 : 640;
    const top = (GAME_HEIGHT - panelH) / 2;
    const cx = GAME_WIDTH / 2;

    // dim the paused scene and swallow clicks outside the panel
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI.dim, 0.5).setOrigin(0).setInteractive();

    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);

    this.add
      .text(cx, top + 70, t('settings.title'), { fontFamily: FONT, fontSize: '60px', color: UI.titleCss, fontStyle: 'bold' })
      .setOrigin(0.5);

    const left = cx - PANEL_W / 2 + PAD;
    const right = cx + PANEL_W / 2 - PAD;
    const row = (y: number, label: string, options: { label: string; selected: boolean; apply: () => void }[]) => {
      this.add.text(left, y, label, { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
      options.forEach((o, i) => {
        createButton(this, {
          // options are right-aligned so the last one keeps PAD from the panel edge
          x: right - OPTION_W / 2 - (options.length - 1 - i) * (OPTION_W + OPTION_GAP),
          y,
          width: OPTION_W,
          height: 76,
          label: o.label,
          selected: o.selected,
          onClick: () => {
            o.apply();
            saveSession();
            audio.play('click');
            this.scene.restart({ from: this.from });
          },
        });
      });
    };
    const onOff = (current: boolean, set: (on: boolean) => void) =>
      [true, false].map((on) => ({ label: t(on ? 'settings.on' : 'settings.off'), selected: current === on, apply: () => set(on) }));

    row(
      top + 190,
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
    row(top + 290, t('settings.music'), onOff(session.musicOn, (on) => {
      session.musicOn = on;
      audio.setMusic(on);
    }));
    row(top + 390, t('settings.sounds'), onOff(session.soundsOn, (on) => {
      session.soundsOn = on;
      audio.setSounds(on);
    }));

    if (inGame) {
      createButton(this, {
        x: cx,
        y: top + 520,
        width: 420,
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
      x: cx,
      y: top + panelH - 80,
      width: 420,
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
