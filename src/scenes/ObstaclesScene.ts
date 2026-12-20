import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, HELP_OPTIONS, OBSTACLE_OPTIONS, type ObstacleOption } from '../config';
import { saveSession, session } from '../core/session';
import { t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { createButton } from '../ui/Button';
import { addIcon, ICON } from '../ui/icons';
import { createStepSlider } from '../ui/StepSlider';
import { UI, UI_FONT } from '../ui/theme';

const PANEL_W = 1000;
const PAD = 60; // inner horizontal padding of the panel
const ROW_H = 78;
const SLIDER_W = 150;

/**
 * Obstacle selector, opened from the menu: an on/off switch for every obstacle and help.
 * Closing it restarts the menu, so the menu shows the new count.
 */
export class ObstaclesScene extends Phaser.Scene {
  constructor() {
    super('Obstacles');
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    const rows = OBSTACLE_OPTIONS.length + HELP_OPTIONS.length;
    const panelH = 300 + rows * ROW_H + 70; // title, two section headers, rows, close button
    const top = (GAME_HEIGHT - panelH) / 2;
    const left = cx - PANEL_W / 2 + PAD;

    // dim the menu and swallow clicks outside the panel
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI.dim, 0.5).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    this.add.text(cx, top + 62, t('obstacles.title'), { fontFamily: UI_FONT, fontSize: '56px', color: UI.titleCss, fontStyle: 'bold' }).setOrigin(0.5);

    let y = top + 135;
    const header = (key: TranslationKey) => {
      this.add.text(left, y, t(key), { fontFamily: UI_FONT, fontSize: '30px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0, 0.5).setAlpha(0.6);
      y += 55;
    };
    const row = (option: ObstacleOption) => {
      addIcon(this, left + 30, y, ICON[option], 0.95);
      this.add.text(left + 80, y, t(`option.${option}` as TranslationKey), { fontFamily: UI_FONT, fontSize: '38px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0, 0.5);
      createStepSlider(this, {
        x: cx + 150,
        y,
        width: SLIDER_W,
        labels: [t('settings.off'), t('settings.on')],
        index: session.obstacles[option] ? 1 : 0,
        labelSize: 34,
        onChange: (i) => {
          session.obstacles[option] = i === 1;
          saveSession();
        },
      });
      y += ROW_H;
    };

    header('obstacles.hazards');
    OBSTACLE_OPTIONS.forEach(row);
    y += 10;
    header('obstacles.helps');
    HELP_OPTIONS.forEach(row);

    createButton(this, {
      x: cx,
      y: top + panelH - 75,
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
    this.scene.start('Menu'); // restarts the paused menu (refreshes the count) and stops this overlay
  }
}
