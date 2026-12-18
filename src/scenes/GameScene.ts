import Phaser from 'phaser';
import { session } from '../core/session';
import { t } from '../i18n';
import { drawClouds, drawHills, drawSky } from '../scene/drawBackdrop';
import { drawPlot, type PlotAnchors } from '../scene/drawPlot';
import { drawStreet } from '../scene/drawStreet';
import { plotLeft } from '../scene/layout';
import { HOUSE_COLORS } from '../scene/palette';
import { createButton } from '../ui/Button';

/** Static scenery for now; gameplay arrives in the next stages. */
export class GameScene extends Phaser.Scene {
  /** Anchor points of each player's plot (used by gameplay later). */
  plots: PlotAnchors[] = [];

  constructor() {
    super('Game');
  }

  create(): void {
    const g = this.add.graphics();
    drawSky(g);
    drawClouds(g);
    drawHills(g);
    drawStreet(g);

    this.plots = [];
    for (let i = 0; i < session.playerCount; i++) {
      const left = plotLeft(session.playerCount, i);
      this.plots.push(drawPlot(g, left, HOUSE_COLORS[i % HOUSE_COLORS.length], 100 + i));
    }

    createButton(this, {
      x: 130,
      y: 50,
      width: 200,
      height: 70,
      label: t('menu.back'),
      fontSize: 32,
      onClick: () => this.scene.start('Menu'),
    });
  }
}
