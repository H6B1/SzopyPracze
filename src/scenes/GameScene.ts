import Phaser from 'phaser';
import { WIND_DURATION_MAX, WIND_DURATION_MIN, WIND_PREVIEW_IN_SCENE, GAME_WIDTH } from '../config';
import { session } from '../core/session';
import { Clouds } from '../effects/Clouds';
import { Wind } from '../effects/Wind';
import { t } from '../i18n';
import { bakeStatic } from '../scene/bake';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { drawYards, type YardAnchors } from '../scene/drawYard';
import { drawStreet } from '../scene/drawStreet';
import { yardStyleFor } from '../scene/yardStyle';
import { createButton } from '../ui/Button';

/** Static scenery for now; gameplay arrives in the next stages. */
export class GameScene extends Phaser.Scene {
  /** Anchor points of each player's yard (used by gameplay later). */
  yards: YardAnchors[] = [];
  private wind!: Wind;
  private clouds!: Clouds;

  constructor() {
    super('Game');
  }

  create(): void {
    const styles = session.players.slice(0, session.playerCount).map((p) => yardStyleFor(p.raccoon));
    // static layers are drawn once into textures (see bakeStatic): sky, then clouds, then hills/street/yards
    bakeStatic(this, (g) => drawSky(g), -3);
    this.clouds = new Clouds(this, -2);
    this.yards = bakeStatic(
      this,
      (g) => {
        drawHills(g);
        drawStreet(g);
        return drawYards(g, styles);
      },
      -1,
    );

    this.wind = new Wind(this);
    if (WIND_PREVIEW_IN_SCENE) this.scheduleWindPreview(3);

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

  update(_time: number, delta: number): void {
    this.wind.update(delta);
    this.clouds.update(delta, this.wind.cloudPush);
  }

  /** Temporary preview: random wind every few seconds (the real schedule comes with the obstacles). */
  private scheduleWindPreview(delaySeconds: number): void {
    this.time.delayedCall(delaySeconds * 1000, () => {
      const strength = Math.random() < 0.5 ? 'light' : 'strong';
      const duration = Phaser.Math.FloatBetween(WIND_DURATION_MIN, WIND_DURATION_MAX);
      this.wind.start(strength, duration);
      this.showToast(t(strength === 'light' ? 'obstacle.windLight' : 'obstacle.windStrong'));
      this.scheduleWindPreview(duration + Phaser.Math.FloatBetween(4, 8));
    });
  }

  private showToast(message: string): void {
    const text = this.add
      .text(GAME_WIDTH / 2, 60, message, { fontFamily: 'sans-serif', fontSize: '48px', color: '#ffffff', fontStyle: 'bold', stroke: '#24401e', strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(100);
    this.tweens.add({ targets: text, alpha: 0, delay: 1800, duration: 500, onComplete: () => text.destroy() });
  }
}
