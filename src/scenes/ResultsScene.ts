import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RACCOON_PLACEHOLDER_COLORS } from '../config';
import { session } from '../core/session';
import { t } from '../i18n';
import { createButton } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';

interface ResultsData {
  scores: number[];
}

const PANEL_W = 900;
const ROW_H = 76;

/** End of match: scores (best first), the winner, play again / back to menu. Shown over the paused game. */
export class ResultsScene extends Phaser.Scene {
  private scores: number[] = [];

  constructor() {
    super('Results');
  }

  init(data: ResultsData): void {
    this.scores = data.scores;
  }

  create(): void {
    const ranking = this.scores.map((points, i) => ({ points, i })).sort((a, b) => b.points - a.points);
    const multi = ranking.length > 1;
    const panelH = 300 + ranking.length * ROW_H + (multi ? 70 : 0);
    const top = (GAME_HEIGHT - panelH) / 2;
    const cx = GAME_WIDTH / 2;
    const name = (i: number) => t('menu.player', { n: i + 1 });

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI.dim, 0.5).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);

    const style = (size: number, color: string = UI.inkCss) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' });
    this.add.text(cx, top + 70, t('end.title'), style(64, UI.titleCss)).setOrigin(0.5);

    let y = top + 150;
    if (multi) {
      const best = ranking[0].points;
      const draw = ranking.filter((r) => r.points === best).length > 1;
      this.add.text(cx, y, draw ? t('end.draw') : t('end.winner', { name: name(ranking[0].i) }), style(44)).setOrigin(0.5);
      y += 70;
    }
    ranking.forEach(({ points, i }) => {
      const color = RACCOON_PLACEHOLDER_COLORS[session.players[i].raccoon];
      g.fillStyle(color, 1).fillCircle(cx - 220, y, 22);
      g.lineStyle(3, UI.ink, 1).strokeCircle(cx - 220, y, 22);
      this.add.text(cx - 180, y, t('end.result', { name: name(i), points }), style(40)).setOrigin(0, 0.5);
      y += ROW_H;
    });

    const buttonsY = top + panelH - 75;
    createButton(this, {
      x: cx - 200,
      y: buttonsY,
      width: 360,
      height: 90,
      label: t('end.playAgain'),
      fontSize: 38,
      fill: UI.accent,
      onClick: () => this.scene.start('Game'),
    });
    createButton(this, {
      x: cx + 200,
      y: buttonsY,
      width: 360,
      height: 90,
      label: t('end.menu'),
      fontSize: 38,
      onClick: () => {
        this.scene.stop('Game');
        this.scene.start('Menu');
      },
    });
  }
}
