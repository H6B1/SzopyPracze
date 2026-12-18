import Phaser from 'phaser';
import { session } from '../core/session';
import { t } from '../i18n';
import { drawClouds, drawHills, drawSky } from '../scene/drawBackdrop';
import { drawYard, type YardAnchors } from '../scene/drawYard';
import { drawStreet } from '../scene/drawStreet';
import { yardLeft } from '../scene/layout';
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
    drawHills(g);
    drawStreet(g);

    this.yards = [];
    for (let i = 0; i < session.playerCount; i++) {
      const left = yardLeft(session.playerCount, i);
      this.yards.push(drawYard(g, left, yardStyleFor(session.players[i].raccoon), 100 + i));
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
