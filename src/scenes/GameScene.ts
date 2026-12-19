import Phaser from 'phaser';
import { GAME_WIDTH, KEY_HINTS, RACCOON_PLACEHOLDER_COLORS, SAME_CLOTHES_FOR_ALL, TOUCH_PAD_Y, WIND_DURATION_MAX, WIND_DURATION_MIN, WIND_PREVIEW_IN_SCENE } from '../config';
import { randomSeed, Rng } from '../core/rng';
import { session } from '../core/session';
import { Clouds } from '../effects/Clouds';
import { Wind } from '../effects/Wind';
import { Hud } from '../game/Hud';
import { KeyboardInput } from '../game/KeyboardInput';
import type { PlayerInput } from '../game/PlayerInput';
import { TouchInput } from '../game/TouchInput';
import { YardModel } from '../game/YardModel';
import { YardView } from '../game/YardView';
import { t } from '../i18n';
import { bakeLayers, bakeStatic } from '../scene/bake';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { drawYards, FRONT_LAYER_Y, lineGroundY, type YardAnchors } from '../scene/drawYard';
import { gardenGrid } from '../scene/gardenGrid';
import { YARD_WIDTH, yardLeft } from '../scene/layout';
import { drawStreet } from '../scene/drawStreet';
import { yardStyleFor } from '../scene/yardStyle';
import { addSettingsButton } from '../ui/settingsButton';
import { UI, UI_FONT } from '../ui/theme';

interface PlayerSlot {
  model: YardModel;
  view: YardView;
  input: PlayerInput;
}

/** The match: one yard per player, each with its own model, view and controls. */
export class GameScene extends Phaser.Scene {
  /** Anchor points of each player's yard. */
  yards: YardAnchors[] = [];
  private wind!: Wind;
  private clouds!: Clouds;
  private players: PlayerSlot[] = [];
  private hud!: Hud;
  private timeLeft = 0;
  private ended = false;

  constructor() {
    super('Game');
  }

  create(): void {
    const styles = session.players.slice(0, session.playerCount).map((p) => yardStyleFor(p.raccoon));
    // static layers are drawn once into textures (see bakeStatic): sky, then clouds, then hills/street/yards.
    // The drying line and the front fence get their own layers at their ground y, so characters sort between them.
    bakeStatic(this, (g) => drawSky(g), -3);
    this.clouds = new Clouds(this, -2);
    const lineY = lineGroundY(gardenGrid(yardLeft(styles.length, 0)));
    this.yards = bakeLayers(this, [-1, lineY, FRONT_LAYER_Y], ([ground, line, front]) => {
      drawHills(ground);
      drawStreet(ground);
      return drawYards({ ground, line, front }, styles);
    });

    this.wind = new Wind(this);
    if (WIND_PREVIEW_IN_SCENE) this.scheduleWindPreview(3);

    // one clothes sequence for everybody (or one per player), see SAME_CLOTHES_FOR_ALL
    const seed = randomSeed();
    this.players = this.yards.map((yard, i) => {
      const model = new YardModel(new Rng(SAME_CLOTHES_FOR_ALL ? seed : seed + i * 7919), new Rng(seed ^ 0x5bd1e995), session.tempo, yard.lineSlots);
      const setup = session.players[i];
      return { model, view: new YardView(this, model, yard, setup.raccoon), input: this.createInput(i, yard) };
    });
    this.hud = new Hud(
      this,
      this.yards.map((y, i) => ({ x: y.grid.corner(y.grid.cols / 2, y.grid.rows / 2).x, raccoon: session.players[i].raccoon })),
    );
    this.timeLeft = session.durationMin * 60;
    this.ended = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.players.forEach((p) => p.input.destroy()));

    addSettingsButton(this);
  }

  /** Touch pad over the street below the yard, or keyboard keys with a hint in the same place. */
  private createInput(i: number, yard: YardAnchors): PlayerInput {
    const setup = session.players[i];
    const left = yard.grid.leftX;
    const width = YARD_WIDTH;
    if (setup.controls === 'touch') {
      return new TouchInput(this, left, width, RACCOON_PLACEHOLDER_COLORS[setup.raccoon]);
    }
    this.add
      .text(left + width / 2, TOUCH_PAD_Y, KEY_HINTS[i], {
        fontFamily: UI_FONT,
        fontSize: '30px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: UI.inkCss,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0.75)
      .setDepth(1400);
    return new KeyboardInput(this, i);
  }

  update(_time: number, delta: number): void {
    this.wind.update(delta);
    this.clouds.update(delta, this.wind.cloudPush);
    if (this.ended) return;

    const dt = Math.min(delta, 100) / 1000;
    for (const { model, view, input } of this.players) {
      const cmd = input.poll(dt);
      if (cmd.move) model.move(cmd.move);
      if (cmd.action) {
        const event = model.action();
        if (event) view.showEvent(event);
      }
      model.update(dt);
      view.update(dt);
    }
    this.timeLeft -= dt;
    this.hud.update(this.players.map((p) => p.model.score), this.timeLeft);
    if (this.timeLeft <= 0) this.endMatch();
  }

  private endMatch(): void {
    this.ended = true;
    this.scene.pause();
    this.scene.launch('Results', { scores: this.players.map((p) => p.model.score) });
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
      .text(GAME_WIDTH / 2, 150, message, { fontFamily: 'sans-serif', fontSize: '48px', color: '#ffffff', fontStyle: 'bold', stroke: '#24401e', strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(2000);
    this.tweens.add({ targets: text, alpha: 0, delay: 1800, duration: 500, onComplete: () => text.destroy() });
  }
}
