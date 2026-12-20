import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RACCOON_COLORS } from '../config';
import { session } from '../core/session';
import { TEX } from '../game/textures';
import { raccoonName, t } from '../i18n';
import { createButton } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';

interface ResultsData {
  scores: number[];
}

const PANEL_W = 1000;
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
    const coop = session.mode === 'coop';
    const header = multi || coop; // a line above the rows: the winner, or the team total in co-op
    const panelH = 315 + ranking.length * ROW_H + (header ? 70 : 0);
    const top = (GAME_HEIGHT - panelH) / 2;
    const cx = GAME_WIDTH / 2;
    const raccoon = (i: number) => session.players[i].raccoon;
    const name = (i: number) => `${t('menu.player', { n: i + 1 })} · ${raccoonName(raccoon(i))}`;

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI.dim, 0.5).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);

    const style = (size: number, color: string = UI.inkCss) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' });
    this.add.text(cx, top + 70, t('end.title'), style(64, UI.titleCss)).setOrigin(0.5);

    let y = top + 150;
    if (coop) {
      const total = this.scores.reduce((a, b) => a + b, 0);
      this.add.text(cx, y, t('end.team', { points: total }), style(48)).setOrigin(0.5);
      y += 70;
    } else if (multi) {
      const best = ranking[0].points;
      const draw = ranking.filter((r) => r.points === best).length > 1;
      this.add.text(cx, y, draw ? t('end.draw') : t('end.winner', { name: raccoonName(raccoon(ranking[0].i)) }), style(44)).setOrigin(0.5);
      y += 70;
    }
    const best = ranking[0].points;
    ranking.forEach(({ points, i }) => {
      g.fillStyle(RACCOON_COLORS[raccoon(i)], 0.5).fillEllipse(cx - 290, y + 30, 70, 16);
      const img = this.add.image(cx - 290, y + 34, TEX.raccoon(raccoon(i))).setOrigin(0.5, 1).setScale(0.62);
      // the winners hop; in co-op the whole team does
      if (coop || (multi && points === best)) this.tweens.add({ targets: img, y: img.y - 14, duration: 280, yoyo: true, repeat: -1, ease: 'Sine.easeOut' });
      this.add.text(cx - 240, y, t('end.result', { name: name(i), points }), style(38)).setOrigin(0, 0.5);
      y += ROW_H;
    });

    const buttonsY = top + panelH - 90;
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
