import Phaser from 'phaser';
import { FPS_OPTIONS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { saveSession, session } from '../core/session';
import { t } from '../i18n';
import { createButton } from '../ui/Button';

interface SettingsData {
  from: string; // key of the paused scene underneath
}

const FONT = 'sans-serif';
const DARK = '#4a3d73';
const PANEL_W = 900;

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
    const panelH = inGame ? 560 : 440;
    const top = (GAME_HEIGHT - panelH) / 2;
    const cx = GAME_WIDTH / 2;

    // dim the paused scene and swallow clicks outside the panel
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x2b2a3a, 0.55).setOrigin(0).setInteractive();

    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.95).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, 0x5b4b8a, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);

    this.add
      .text(cx, top + 70, t('settings.title'), { fontFamily: FONT, fontSize: '60px', color: '#5b4b8a', fontStyle: 'bold' })
      .setOrigin(0.5);

    // frame rate
    const fpsY = top + 190;
    this.add.text(cx - PANEL_W / 2 + 60, fpsY, t('menu.fps'), { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    FPS_OPTIONS.forEach((n, i) => {
      createButton(this, {
        x: cx + 120 + i * 230,
        y: fpsY,
        width: 200,
        height: 76,
        label: `${n} FPS`,
        selected: session.fps === n,
        onClick: () => {
          session.fps = n;
          this.game.loop.targetFps = n; // applies immediately
          saveSession();
          this.scene.restart({ from: this.from });
        },
      });
    });

    if (inGame) {
      createButton(this, {
        x: cx,
        y: top + 320,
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
      fill: 0xffd98a,
      onClick: () => this.close(),
    });

    this.input.keyboard?.on('keydown-ESC', () => this.close());
  }

  private close(): void {
    this.scene.resume(this.from);
    this.scene.stop();
  }
}
