import Phaser from 'phaser';
import { coopStarsPerMin, GAME_HEIGHT, GAME_WIDTH, RACCOON_COLORS } from '../config';
import { COOP_TEX } from '../game/coopTextures';
import { activePlayerCount, session } from '../core/session';
import { TEX } from '../game/textures';
import { raccoonName, t } from '../i18n';
import { createButton } from '../ui/Button';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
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
    centerDesign(this, { w: PANEL_W + 40, h: 720 });
    onViewChange(this, () => centerDesign(this, { w: PANEL_W + 40, h: 720 }));
    if (session.mode === 'coop') {
      this.createCoop(this.scores[0] ?? 0);
      return;
    }
    const ranking = this.scores.map((points, i) => ({ points, i })).sort((a, b) => b.points - a.points);
    const multi = ranking.length > 1;
    const panelH = 315 + ranking.length * ROW_H + (multi ? 70 : 0); // with a line above the rows: the winner
    const top = (GAME_HEIGHT - panelH) / 2;
    const cx = GAME_WIDTH / 2;
    const raccoon = (i: number) => session.players[i].raccoon;
    const name = (i: number) => `${t('menu.player', { n: i + 1 })} · ${raccoonName(raccoon(i))}`;

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);

    const style = (size: number, color: string = UI.inkCss) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' });
    this.add.text(cx, top + 70, t('end.title'), style(64, UI.titleCss)).setOrigin(0.5);

    let y = top + 150;
    if (multi) {
      const best = ranking[0].points;
      const draw = ranking.filter((r) => r.points === best).length > 1;
      this.add.text(cx, y, draw ? t('end.draw') : t('end.winner', { name: raccoonName(raccoon(ranking[0].i)) }), style(44)).setOrigin(0.5);
      y += 70;
    }
    const best = ranking[0].points;
    ranking.forEach(({ points, i }) => {
      g.fillStyle(RACCOON_COLORS[raccoon(i)], 0.5).fillEllipse(cx - 290, y + 30, 70, 16);
      const img = this.add.image(cx - 290, y + 34, TEX.raccoon(raccoon(i))).setOrigin(0.5, 1).setScale(0.62);
      // the winners hop
      if (multi && points === best) this.tweens.add({ targets: img, y: img.y - 14, duration: 280, yoyo: true, repeat: -1, ease: 'Sine.easeOut' });
      this.add.text(cx - 240, y, t('end.result', { name: name(i), points }), style(38)).setOrigin(0, 0.5);
      y += ROW_H;
    });

    this.addButtons(top + panelH - 90);
  }

  /** Co-op: the team's points, 1-3 stars for them, and the raccoons hopping. */
  private createCoop(points: number): void {
    const panelH = 650;
    const top = (GAME_HEIGHT - panelH) / 2;
    const cx = GAME_WIDTH / 2;
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, panelH, 30);
    const style = (size: number, color: string = UI.inkCss) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' });
    this.add.text(cx, top + 70, t('end.title'), style(64, UI.titleCss)).setOrigin(0.5);
    this.add.text(cx, top + 150, t('end.team', { points }), style(48)).setOrigin(0.5);

    // stars: earned ones pop in one after another
    const perMin = points / session.durationMin;
    const count = activePlayerCount();
    const needs = coopStarsPerMin(count);
    const earned = needs.filter((need) => perMin >= need).length;
    needs.forEach((_, k) => {
      const on = k < earned;
      const star = this.add.image(cx + (k - 1) * 150, top + 270 - (k === 1 ? 16 : 0), COOP_TEX.star(on));
      if (!on) return;
      star.setScale(0);
      this.tweens.add({ targets: star, scale: 1, delay: 300 + k * 350, duration: 380, ease: 'Back.easeOut' });
    });

    // the team
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * 170;
      const raccoon = session.players[i].raccoon;
      g.fillStyle(RACCOON_COLORS[raccoon], 0.5).fillEllipse(x, top + 460, 90, 18);
      const img = this.add.image(x, top + 464, TEX.raccoon(raccoon)).setOrigin(0.5, 1).setScale(0.9);
      this.tweens.add({ targets: img, y: img.y - 14, duration: 280, delay: i * 140, yoyo: true, repeat: -1, ease: 'Sine.easeOut' });
    }
    this.addButtons(top + panelH - 90);
  }

  private addButtons(buttonsY: number): void {
    const cx = GAME_WIDTH / 2;
    createButton(this, {
      x: cx - 200,
      y: buttonsY,
      width: 360,
      height: 90,
      label: t('end.playAgain'),
      fontSize: 38,
      fill: UI.accent,
      onClick: () => this.scene.start('Game', { ask: false }),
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
