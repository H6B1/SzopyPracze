import Phaser from 'phaser';
import { session } from '../core/session';
import { t } from '../i18n';
import { drawClouds, drawHills, drawPuffyClouds, drawSky } from '../scene/drawBackdrop';
import { drawYards, type YardAnchors } from '../scene/drawYard';
import { drawStreet } from '../scene/drawStreet';
import { yardStyleFor } from '../scene/yardStyle';
import { createButton } from '../ui/Button';

/** Static scenery for now; gameplay arrives in the next stages. */
export class GameScene extends Phaser.Scene {
  /** Anchor points of each player's yard (used by gameplay later). */
  yards: YardAnchors[] = [];

  constructor() {
    super('Game');
  }

  create(): void {
    const g = this.add.graphics();
    drawSky(g);
    drawClouds(g);
    drawPuffyClouds(g);
    drawHills(g);
    drawStreet(g);

    const styles = session.players.slice(0, session.playerCount).map((p) => yardStyleFor(p.raccoon));
    this.yards = drawYards(g, styles);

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
