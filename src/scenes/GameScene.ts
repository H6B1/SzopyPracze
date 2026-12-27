import Phaser from 'phaser';
import { COOP_COLS, COOP_GARDEN_COL, COOP_ROWS, GAME_WIDTH, RACCOON_COLORS, SAME_CLOTHES_FOR_ALL, SAME_OBSTACLES_FOR_ALL, TIME_TICK_FROM, TOUCH_PAD_Y, type ObstacleOption, type ObstacleType } from '../config';
import { randomSeed, Rng } from '../core/rng';
import { activeObstacles, optionAvailable, session } from '../core/session';
import { centerDesign } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { setMusicForMode } from '../audio/Music';
import { Clouds } from '../effects/Clouds';
import { ObstacleFx } from '../effects/ObstacleFx';
import { Sun } from '../effects/Sun';
import { Wind } from '../effects/Wind';
import { FRIEND_ANIMALS, type FriendAnimal } from '../game/animals';
import type { ClothesLine } from '../game/ClothesLine';
import { CoopModel, type CoopEvent } from '../game/CoopModel';
import { CoopView } from '../game/CoopView';
import { Hud } from '../game/Hud';
import { KeyboardInput } from '../game/KeyboardInput';
import { ObstacleScheduler, type Obstacle, type ObstacleEvent } from '../game/ObstacleScheduler';
import { Traffic } from '../game/Traffic';
import { CAR_PAINTS } from '../game/textures';
import type { PlayerInput } from '../game/PlayerInput';
import { TouchInput } from '../game/TouchInput';
import { YardModel } from '../game/YardModel';
import { YardView } from '../game/YardView';
import { t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import type { Sfx } from '../audio/AudioEngine';
import { bakeLayers, bakeStatic } from '../scene/bake';
import { addCoopWalls, coopLeft, coopLineGroundY, drawCoopScene } from '../scene/drawCoop';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { drawYards, FRONT_LAYER_Y, lineGroundY, type YardAnchors } from '../scene/drawYard';
import { gardenGrid } from '../scene/gardenGrid';
import { CELL_W, YARD_WIDTH, yardLeft } from '../scene/layout';
import { drawStreet } from '../scene/drawStreet';
import { yardStyleFor, type YardStyle } from '../scene/yardStyle';
import { createKeyHint } from '../ui/keyHint';
import { addSettingsButton } from '../ui/settingsButton';

/** Warning shown before each obstacle (light wind has its own). */
const WARNING_KEYS: Record<ObstacleType, TranslationKey> = {
  ball: 'obstacle.ball',
  bird: 'obstacle.bird',
  rain: 'obstacle.rain',
  wind: 'obstacle.windStrong',
  sun: 'obstacle.sun',
  friend: 'obstacle.friend',
};

/** Sound of each co-op event. */
const COOP_SOUNDS: Record<CoopEvent['kind'], Sfx> = {
  take: 'take',
  pickUp: 'pickUp',
  putDown: 'putDown',
  hang: 'hang',
  unhang: 'unhang',
  load: 'load',
  unload: 'pickUp',
  deliver: 'deliver',
};

/** The co-op match: one shared house and garden, two raccoons. */
interface CoopMatch {
  model: CoopModel;
  view: CoopView;
  inputs: PlayerInput[];
}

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
  private sun!: Sun;
  private players: PlayerSlot[] = [];
  /** Set in the co-op mode (then `players` is empty). */
  private coop: CoopMatch | null = null;
  private hud!: Hud;
  /** Seconds left in the match (public for the dev API). */
  timeLeft = 0;
  /** Match speed multiplier (dev API only; 1 in the game). */
  timeScale = 1;
  private ended = false;
  private obstacles!: ObstacleScheduler;
  private obstacleFx!: ObstacleFx;
  private traffic!: Traffic;
  private targetRng!: Rng;
  /** Yards affected by the obstacle in progress. */
  private obstacleTargets: number[] = [];

  constructor() {
    super('Game');
  }

  create(): void {
    setMusicForMode(session.mode);
    centerDesign(this);
    const styles = session.players.slice(0, session.playerCount).map((p) => yardStyleFor(p.raccoon));
    // static layers are drawn once into textures (see bakeStatic): sky, then clouds, then hills/street/yards.
    // The drying line and the front fence get their own layers at their ground y, so characters sort between them.
    bakeStatic(this, (g) => drawSky(g), -3);
    this.clouds = new Clouds(this, -2);
    this.sun = new Sun(this);
    this.coop = null;
    this.players = [];
    const seed = randomSeed();
    const obstacleSeed = (seed ^ 0x5bd1e995) >>> 0;
    if (session.mode === 'coop') this.createCoop(seed, obstacleSeed);
    else this.createVersus(styles, seed, obstacleSeed);
    this.wind = new Wind(this);
    // some options don't exist in co-op (the friend)
    const options = Object.fromEntries(Object.entries(activeObstacles()).map(([o, on]) => [o, on && optionAvailable(o as ObstacleOption)])) as ReturnType<typeof activeObstacles>;
    this.obstacles = new ObstacleScheduler(new Rng(obstacleSeed + 1), session.tempo, options);
    this.targetRng = new Rng(obstacleSeed + 2);
    this.traffic = new Traffic(new Rng(obstacleSeed + 3), CAR_PAINTS.length);
    this.obstacleFx = new ObstacleFx(this, this.yards, {
      hasPuddle: (i) => this.lineOf(i).hasPuddle,
      carSplash: (i) => this.lineOf(i).splashByCar(),
      birdAim: (i) => this.lineOf(i).birdAim(),
      birdHit: (i, slot) => this.lineOf(i).birdHit(slot),
      slotTaken: (i, slot) => this.lineOf(i).slots[slot].item !== null,
      ballHit: (i) => this.lineOf(i).ballHit(),
    });
    this.timeLeft = session.durationMin * 60;
    this.ended = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.players.forEach((p) => p.input.destroy());
      this.coop?.inputs.forEach((input) => input.destroy());
      audio.stopAllLoops();
    });

    addSettingsButton(this);
  }

  /** One yard per player, each with its own model and view. */
  private createVersus(styles: YardStyle[], seed: number, obstacleSeed: number): void {
    const lineY = lineGroundY(gardenGrid(yardLeft(styles.length, 0)));
    this.yards = bakeLayers(this, [-1, lineY, FRONT_LAYER_Y], ([ground, line, front]) => {
      drawHills(ground);
      drawStreet(ground);
      return drawYards({ ground, line, front }, styles);
    }).result;
    // one clothes sequence for everybody (or one per player), see SAME_CLOTHES_FOR_ALL;
    // obstacles hit every yard the same way (or one random yard each time), see SAME_OBSTACLES_FOR_ALL
    this.players = this.yards.map((yard, i) => {
      const clothesRng = new Rng(SAME_CLOTHES_FOR_ALL ? seed : seed + i * 7919);
      const hitRng = new Rng(SAME_OBSTACLES_FOR_ALL ? obstacleSeed : obstacleSeed + i * 7919);
      const model = new YardModel(clothesRng, hitRng, session.tempo, yard.lineSlots, session.obstacles.puddles);
      const setup = session.players[i];
      return { model, view: new YardView(this, model, yard, setup.raccoon), input: this.createInput(i, yard.grid.leftX, YARD_WIDTH) };
    });
    this.hud = new Hud(
      this,
      this.yards.map((y, i) => ({ x: y.grid.corner(y.grid.cols / 2, y.grid.rows / 2).x, raccoon: session.players[i].raccoon })),
    );
  }

  /** One shared house and garden; the obstacles only see the garden (as one yard). */
  private createCoop(seed: number, obstacleSeed: number): void {
    const lineY = coopLineGroundY(gardenGrid(coopLeft(), COOP_COLS, COOP_ROWS));
    const anchors = bakeLayers(this, [-1, lineY, FRONT_LAYER_Y], ([ground, line, front]) => {
      drawHills(ground);
      drawStreet(ground);
      return drawCoopScene({ ground, line, front });
    }).result;
    addCoopWalls(this, anchors.walls);
    const [gateLeaf] = addCoopWalls(this, [anchors.gate]);
    this.yards = [anchors.fx];
    const model = new CoopModel(new Rng(seed), new Rng(obstacleSeed), session.tempo, activeObstacles().puddles);
    const raccoons = model.players.map((_, i) => session.players[i].raccoon);
    const view = new CoopView(this, model, anchors, raccoons, gateLeaf);
    // the left pad in front of the house, the right one in front of the garden
    const left = anchors.grid.leftX;
    const split = left + COOP_GARDEN_COL * CELL_W;
    const inputs = [this.createInput(0, left, split - left), this.createInput(1, split, anchors.grid.corner(COOP_COLS, COOP_ROWS).x - split)];
    this.coop = { model, view, inputs };
    this.hud = new Hud(this, [], true);
  }

  /** Touch pad over the street in front of the player's part of the screen, or keyboard keys with a hint in the same place. */
  private createInput(i: number, left: number, width: number): PlayerInput {
    const setup = session.players[i];
    if (setup.controls === 'touch') {
      return new TouchInput(this, left, width, RACCOON_COLORS[setup.raccoon]);
    }
    createKeyHint(this, left + width / 2, TOUCH_PAD_Y, i, 1.1).setAlpha(0.85).setDepth(1400);
    return new KeyboardInput(this, i);
  }

  update(_time: number, delta: number): void {
    this.wind.update(delta);
    this.clouds.update(delta, this.wind.cloudPush);
    this.sun.update(delta);
    if (this.ended) return;

    const dt = (Math.min(delta, 100) / 1000) * this.timeScale;
    for (const e of this.obstacles.update(dt)) this.handleObstacle(e);
    this.traffic.paused = this.obstacleFx.roadBlocked || !!this.coop?.view.busInStreet; // a school bus stands in the street
    for (const car of this.traffic.update(dt)) this.obstacleFx.addCar(car);
    this.obstacleFx.update(dt);
    if (this.coop) this.updateCoop(dt, this.coop);
    for (const { model, view, input } of this.players) {
      const cmd = input.poll(dt);
      if (cmd.move && model.move(cmd.move)) audio.play('step');
      if (cmd.action) {
        const event = model.action();
        if (event) {
          view.showEvent(event);
          audio.play(event.kind);
        }
      }
      model.update(dt);
      for (const event of model.takeEvents()) {
        view.showEvent(event);
        audio.play(event.kind);
      }
      view.update(dt);
    }
    const before = Math.ceil(this.timeLeft);
    this.timeLeft -= dt;
    const now = Math.ceil(this.timeLeft);
    if (now < before && now > 0 && now <= TIME_TICK_FROM) audio.play('tick');
    this.hud.update(this.scores(), this.timeLeft);
    if (this.timeLeft <= 0) this.endMatch();
  }

  private endMatch(): void {
    this.ended = true;
    audio.play('timeUp');
    audio.stopAllLoops();
    this.scene.pause();
    this.scene.launch('Results', { scores: this.scores() });
  }

  private updateCoop(dt: number, { model, view, inputs }: CoopMatch): void {
    inputs.forEach((input, i) => {
      const cmd = input.poll(dt);
      if (cmd.move && model.move(i, cmd.move)) audio.play('step');
      if (cmd.action) model.action(i); // its event comes out of takeEvents below
    });
    model.update(dt);
    for (const event of model.takeEvents()) {
      view.showEvent(event);
      audio.play(COOP_SOUNDS[event.kind]);
    }
    view.update(dt);
  }

  /** Points of each player, or the one team score in co-op. */
  private scores(): number[] {
    return this.coop ? [this.coop.model.score] : this.players.map((p) => p.model.score);
  }

  /** The drying line of a yard (the obstacles hit it); co-op has one. */
  private lineOf(i: number): ClothesLine {
    return this.coop ? this.coop.model.line : this.players[i].model.line;
  }

  private handleObstacle({ phase, obstacle }: ObstacleEvent): void {
    if (phase === 'warn') {
      const all = this.yards.map((_, i) => i);
      this.obstacleTargets = SAME_OBSTACLES_FOR_ALL ? all : [this.targetRng.pick(all)];
      const key = obstacle.type === 'wind' && obstacle.strength === 'light' ? 'obstacle.windLight' : WARNING_KEYS[obstacle.type];
      this.showToast(t(obstacle.type === 'friend' && this.obstacleTargets.length > 1 ? 'obstacle.friends' : key));
      audio.play(obstacle.type === 'rain' ? 'thunder' : obstacle.type === 'sun' ? 'sun' : 'warning');
      this.obstacleFx.warn(obstacle, this.obstacleTargets);
      return;
    }
    const targets = this.obstacleTargets.map((i) => this.lineOf(i));
    if (phase === 'start') {
      this.obstacleFx.start(obstacle, this.obstacleTargets);
      if (obstacle.type === 'rain') {
        targets.forEach((m) => m.setRain(true));
        audio.startLoop('rain');
      }
      if (obstacle.type === 'wind') {
        audio.startLoop('wind');
        this.wind.start(obstacle.strength!, obstacle.duration);
        targets.forEach((m) => m.setWind(obstacle.strength!));
      }
      if (obstacle.type === 'friend') {
        const animals = this.friendAnimals(obstacle);
        this.obstacleTargets.forEach((i, k) => this.players[i]?.model.friendVisit(obstacle.jobs!, animals[k % animals.length]));
      }
      if (obstacle.type === 'sun') {
        this.sun.shine();
        targets.forEach((m) => m.setSun(true));
      }
      return;
    }
    this.obstacleFx.end(obstacle);
    if (obstacle.type === 'rain' || obstacle.type === 'wind') audio.stopLoop(obstacle.type);
    if (obstacle.type === 'rain') targets.forEach((m) => m.setRain(false));
    if (obstacle.type === 'wind') targets.forEach((m) => m.setWind('none'));
    if (obstacle.type === 'sun') {
      this.sun.hide();
      targets.forEach((m) => m.setSun(false));
    }
  }

  /** The yard models of the players (for the dev API). */
  get models(): YardModel[] {
    return this.players.map((p) => p.model);
  }

  /** The co-op model, in a co-op match (for the dev API). */
  get coopModel(): CoopModel | null {
    return this.coop?.model ?? null;
  }

  /** Starts an event right away (dev API). */
  forceObstacle(type: ObstacleType, options: Partial<Obstacle> = {}): void {
    this.obstacles.force(type, options);
  }

  /** Every yard gets a different friend (a fox, a bunny...): the animals shuffled with the visit's seed. */
  private friendAnimals(obstacle: Obstacle): FriendAnimal[] {
    if (obstacle.animal) return [obstacle.animal];
    const rng = new Rng(obstacle.look!);
    const animals = [...FRIEND_ANIMALS];
    for (let i = animals.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [animals[i], animals[j]] = [animals[j], animals[i]];
    }
    return animals;
  }

  private showToast(message: string): void {
    const text = this.add
      .text(GAME_WIDTH / 2, 150, message, { fontFamily: 'sans-serif', fontSize: '48px', color: '#ffffff', fontStyle: 'bold', stroke: '#24401e', strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(2000);
    this.tweens.add({ targets: text, alpha: 0, delay: 1800, duration: 500, onComplete: () => text.destroy() });
  }
}
