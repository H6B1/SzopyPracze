import Phaser from 'phaser';
import { COOP_COLS, COOP_ROWS, COOP_TEAMS, HELP_OPTIONS, PLOUGH_DELAY, PLOUGH_LANE_GAP, RACCOON_COLORS, RAINBOW_DURATION, RAINBOW_MULTIPLIER, SAME_CLOTHES_FOR_ALL, SAME_OBSTACLES_FOR_ALL, SEASON_RULES, SEASONS, SLOW_VEHICLE, TIME_TICK_FROM, TRAFFIC_CROSS_TIME, type ObstacleOption, type ObstacleType, type Season } from '../config';
import { randomSeed, Rng } from '../core/rng';
import { activeObstacles, activePlayerCount, optionAvailable, session } from '../core/session';
import { onViewChange } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { setMusicForMode } from '../audio/Music';
import { Clouds } from '../effects/Clouds';
import { ObstacleFx } from '../effects/ObstacleFx';
import { Rainbow } from '../effects/Rainbow';
import { SeasonDrift } from '../effects/SeasonDrift';
import { Sun } from '../effects/Sun';
import { Wind } from '../effects/Wind';
import { FRIEND_ANIMALS, type FriendAnimal } from '../game/animals';
import type { ClothesLine } from '../game/ClothesLine';
import { CoopModel, type CoopEvent } from '../game/CoopModel';
import { CoopView } from '../game/CoopView';
import { Hud } from '../game/Hud';
import { KeyboardInput } from '../game/KeyboardInput';
import { ObstacleScheduler, threatTime, type Obstacle, type ObstacleEvent } from '../game/ObstacleScheduler';
import { Traffic } from '../game/Traffic';
import { seasonTraffic } from '../game/vehicles';
import type { PlayerInput } from '../game/PlayerInput';
import type { NextTask } from '../game/tasks';
import { TouchInput } from '../game/TouchInput';
import { YardModel, type YardEvent } from '../game/YardModel';
import { YardView } from '../game/YardView';
import { t } from '../i18n';
import type { Sfx } from '../audio/AudioEngine';
import { bakeLayers, bakeStatic } from '../scene/bake';
import { addPiece } from '../scene/pieces';
import { coopLeft, coopLineGroundY, drawCoopScene } from '../scene/drawCoop';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { addMotes, addSkyLight, addSunbeams, addVignette, LIGHT } from '../effects/light';
import { drawYards, FRONT_LAYER_Y, lineGroundY, type YardAnchors, type YardLayers } from '../scene/drawYard';
import { gardenGrid } from '../scene/gardenGrid';
import { layoutGame, toScreenX, type GameLayout } from '../scene/gameLayout';
import { CELL_W, FENCE_Y, YARD_BACK_Y, YARD_SHEAR, YARD_WIDTH, yardLeft } from '../scene/layout';
import { drawStreet } from '../scene/drawStreet';
import { applySeasonLook, LOOK } from '../scene/season';
import { yardStyleFor } from '../scene/yardStyle';
import { EventBanner } from '../ui/EventBanner';
import { createSeasonBadge } from '../ui/seasonBadge';
import { ICON } from '../ui/icons';
import { isUpright } from '../ui/rotateHint';
import { createKeyHint } from '../ui/keyHint';
import { addSettingsButton } from '../ui/settingsButton';

/** Sound of each versus event. */
const YARD_SOUNDS: Record<YardEvent['kind'], Sfx> = {
  take: 'take',
  hang: 'hang',
  unhang: 'unhang',
  deliver: 'deliver',
  pickUp: 'pickUp',
  returnDirty: 'returnDirty',
  putBack: 'putDown',
  putDown: 'putDown',
  cover: 'chute',
  uncover: 'chute',
  openGate: 'load',
  closeGate: 'load',
  scare: 'kids',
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
  putBack: 'putDown',
  cover: 'chute',
  uncover: 'chute',
  openGate: 'load',
  closeGate: 'load',
  scare: 'kids',
};

// the part of the world that must be seen: from the roofs (co-op: the treetops) down to the first lane of the street
const FIELD_ABOVE_YARD = { versus: 250, coop: 195 };
const FIELD_BELOW_FENCE = 45;
const FIELD_MARGIN = 26; // beside the yards
const EVENT_BANNER_TIME = 4; // s

/** The co-op match: one shared house and garden, two raccoons. */
interface CoopMatch {
  model: CoopModel;
  view: CoopView;
}

interface PlayerSlot {
  model: YardModel;
  view: YardView;
}

const SUNLIGHT_DEPTH = 1030; // above the yards, below the rain, the cars and the HUD
const LIGHT_FADE_MS = 1500;
const SUNBURST = { tint: 0xffe39a, alpha: 0.18 };

/** The match: one yard per player, each with its own model, view and controls. */
export class GameScene extends Phaser.Scene {
  /** Anchor points of each player's yard. */
  yards: YardAnchors[] = [];
  private wind!: Wind;
  private clouds!: Clouds;
  private sun!: Sun;
  private drift!: SeasonDrift;
  private rainbow!: Rainbow;
  /** Seconds the rainbow still stands in the sky. */
  private rainbowLeft = 0;
  /** The snow plough on its way after a snowfall: seconds left, and whether everybody has been warned. */
  private plough: { left: number; warned: boolean } | null = null;
  private farLaneClosed = 0; // s left
  /** The season of this match; it stays the same until the end (public for the dev API). */
  season!: Season;
  private players: PlayerSlot[] = [];
  /** Set in the co-op mode (then `players` is empty). */
  private coop: CoopMatch | null = null;
  private hud?: Hud;
  /** Controls of each player; rebuilt with the rest of the UI when the screen changes its shape. */
  private inputs: PlayerInput[] = [];
  private layout!: GameLayout;
  /** Shows everything that doesn't belong to the world; never moves or zooms. */
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private buildingUi = false;
  private banner!: EventBanner;
  /** The season wheel is up: the match waits for it. */
  private spinning = false;
  private uiParts: { destroy(): void }[] = [];
  private drawStatics!: () => Phaser.GameObjects.GameObject[];
  private statics: Phaser.GameObjects.GameObject[] = [];
  /** Sunbeams and glowing dust over the yards; they go out while it rains. */
  private sunlight!: Phaser.GameObjects.Container;
  /** More beams, while the sun is out. */
  private sunburst!: Phaser.GameObjects.Container;
  /** Seconds left in the match (public for the dev API). */
  timeLeft = 0;
  /** Match speed multiplier (dev API only; 1 in the game). */
  timeScale = 1;
  private ended = false;
  private obstacles!: ObstacleScheduler;
  private obstacleFx!: ObstacleFx;
  private traffic!: Traffic;
  private targetRng!: Rng;
  /** Obstacles and helps of this match: switched on in the menu and possible in the mode. */
  private options!: Record<ObstacleOption, boolean>;
  /** Yards affected by the obstacle in progress. */
  private obstacleTargets: number[] = [];

  constructor() {
    super('Game');
  }

  create(): void {
    setMusicForMode(session.mode);
    this.setUpCameras();
    this.coop = null;
    this.players = [];
    this.hud = undefined;
    this.inputs = [];
    this.uiParts = [];
    this.fitScreen();
    const seed = randomSeed();
    this.season = session.season === 'random' ? new Rng(seed ^ 0x2c1b3c6d).pick(SEASONS) : session.season;
    applySeasonLook(this.season, session.mode); // before anything is drawn
    // some options don't exist in co-op (the friend)
    this.options = Object.fromEntries(Object.entries(activeObstacles()).map(([o, on]) => [o, on && optionAvailable(o as ObstacleOption)])) as ReturnType<typeof activeObstacles>;
    this.clouds = new Clouds(this, -2);
    this.sun = new Sun(this);
    this.sun.place(1 / this.layout.zoom); // the same size on every screen
    this.drift = new SeasonDrift(this);
    this.rainbow = new Rainbow(this);
    this.rainbowLeft = 0;
    this.plough = null;
    this.farLaneClosed = 0;
    const obstacleSeed = (seed ^ 0x5bd1e995) >>> 0;
    if (session.mode === 'coop') this.createCoop(seed, obstacleSeed);
    else this.createVersus(seed, obstacleSeed);
    this.wind = new Wind(this);
    this.obstacles = new ObstacleScheduler(new Rng(obstacleSeed + 1), session.tempo, this.options, SEASON_RULES[this.season].chances);
    this.targetRng = new Rng(obstacleSeed + 2);
    this.traffic = new Traffic(new Rng(obstacleSeed + 3), seasonTraffic(this.season));
    this.obstacleFx = new ObstacleFx(this, this.yards, {
      hasPuddle: (i) => this.lineOf(i).hasPuddle,
      carSplash: (i) => this.lineOf(i).splashByCar(),
      ploughSnow: (i) => this.lineOf(i).buryInSnow(),
      birdAim: (i) => this.lineOf(i).birdAim(),
      birdHit: (i, slot) => this.lineOf(i).birdHit(slot),
      slotTaken: (i, slot) => this.lineOf(i).slots[slot].item !== null,
      covered: (i) => this.lineOf(i).covered,
      ballHit: (i) => this.lineOf(i).ballHit(),
      guarded: (i) => (this.coop ? this.coop.model.players.map((p) => p.pos) : [this.players[i].model.player]).some((p) => this.modelOf(i).gate.isOutside(p)),
      kidsScared: (i) => this.modelOf(i).scareKids(),
      kidsKicked: (i) => (this.modelOf(i).gate.kids = false),
    }, this.ploughs);
    this.timeLeft = session.durationMin * 60;
    this.ended = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.inputs.forEach((input) => input.destroy());
      audio.stopAllLoops();
      applySeasonLook(null, session.mode);
      this.scene.stop('SeasonWheel');
    });
    // the keys may have been changed in the settings
    let keys = JSON.stringify(session.keys);
    const refreshKeys = () => {
      if (keys === JSON.stringify(session.keys)) return;
      keys = JSON.stringify(session.keys);
      this.buildUi();
    };
    this.events.on(Phaser.Scenes.Events.RESUME, refreshKeys);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, refreshKeys));

    this.buildUi();
    this.showStart();
    this.spinning = session.season === 'random';
    if (this.spinning) this.scene.launch('SeasonWheel', { season: this.season, done: () => (this.spinning = false) });
    onViewChange(this, () => {
      this.fitScreen();
      this.sun.place(1 / this.layout.zoom); // the same size on every screen
      this.rainbow.place();
      this.statics.forEach((rt) => rt.destroy());
      this.statics = this.drawStatics();
      this.buildUi();
    });
  }

  /** The main camera shows the world, the UI camera the HUD and the controls; each new object goes to one of them. */
  private setUpCameras(): void {
    const { width, height } = this.scale.gameSize;
    this.uiCamera = this.cameras.add(0, 0, width, height, false, 'ui');
    const assign = (o: Phaser.GameObjects.GameObject) => (this.buildingUi ? this.cameras.main : this.uiCamera).ignore(o);
    this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, assign);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, assign));
  }

  /** Runs `build` with its new objects going to the UI camera. */
  private asUi<T>(build: () => T): T {
    this.buildingUi = true;
    try {
      return build();
    } finally {
      this.buildingUi = false;
    }
  }

  /** Points the camera so the yards fill the screen. */
  private fitScreen(): void {
    const { width, height } = this.scale.gameSize;
    this.uiCamera.setSize(width, height);
    const coop = session.mode === 'coop';
    const count = activePlayerCount();
    const left = coop ? coopLeft() : yardLeft(count, 0);
    const front = coop ? COOP_COLS * CELL_W : count * YARD_WIDTH;
    const field = {
      left: left - FIELD_MARGIN,
      right: left + front + YARD_SHEAR + FIELD_MARGIN,
      top: YARD_BACK_Y - FIELD_ABOVE_YARD[session.mode],
      bottom: FENCE_Y + FIELD_BELOW_FENCE,
    };
    this.layout = layoutGame(this, field, session.players.slice(0, count).map((p) => p.controls), coop);
  }

  /** The HUD and the controls, placed for the current screen. */
  private buildUi(): void {
    this.asUi(() => {
      this.inputs.forEach((input) => input.destroy());
      this.uiParts.forEach((part) => part.destroy());
      this.uiParts = [];
      const { w, safe, hud, spots } = this.layout;
      const coop = session.mode === 'coop';
      this.inputs = spots.map((spot, i) => {
        if (spot.scheme === 'touch') return new TouchInput(this, spot, RACCOON_COLORS[session.players[i].raccoon]);
        this.uiParts.push(createKeyHint(this, spot.keys.x, spot.keys.y, i, 1.1 * hud, spot.keys.maxW).setAlpha(0.9).setDepth(1400));
        return new KeyboardInput(this, i);
      });
      this.banner = new EventBanner(this, this.layout, !coop && spots.length > 1);
      this.uiParts.push(this.banner);
      // a chip above each yard; a single player's chip goes to the corner, clear of the roof
      const chipX = ({ grid }: YardAnchors) => (this.yards.length === 1 ? 0 : toScreenX(this.layout, grid.corner(grid.cols / 2, 0).x));
      const chips = coop ? [] : this.yards.map((y, i) => ({ x: chipX(y), raccoon: session.players[i].raccoon }));
      this.hud?.destroy();
      this.hud = new Hud(this, chips, this.layout, coop, this.hud?.lit);
      this.uiParts.push({ destroy: addSettingsButton(this, { x: w - safe.right - 74 * hud, y: safe.top + 60 * hud, scale: hud }) });
      this.uiParts.push(createSeasonBadge(this, w - safe.right - 74 * hud, safe.top + 154 * hud, hud, this.season));
    });
  }

  /**
   * Draws the static layers once into textures (see scene/bake.ts): sky, then clouds, then hills/street/yards.
   * The drying line and the front fence get their own layers at their ground y, so characters sort between them.
   * Called again when the screen changes its shape; the anchors stay the same then.
   */
  private setStatics<T>(lineYs: number[], draw: (layers: YardLayers, lines: Phaser.GameObjects.Graphics[]) => T): T {
    let anchors!: T;
    this.drawStatics = () => {
      const { result, textures } = bakeLayers(this, [-1.5, -1, FRONT_LAYER_Y, ...lineYs], ([hills, ground, front, ...lines]) => {
        drawHills(hills);
        drawStreet(ground);
        return draw({ ground, line: lines[0], front }, lines);
      });
      anchors = result;
      return [bakeStatic(this, (g) => drawSky(g), -3), ...textures, ...this.drawLight()];
    };
    this.statics = this.drawStatics();
    return anchors;
  }

  /** The light of the season, like in the menu but fainter over the yards, so everything stays easy to see. */
  private drawLight(): Phaser.GameObjects.GameObject[] {
    const { tint, beams } = LIGHT[this.season];
    this.sunburst = this.add.container(0, 0, addSunbeams(this, SUNBURST.tint, SUNBURST.alpha)).setAlpha(0);
    this.sunlight = this.add.container(0, 0, [...addSunbeams(this, tint, beams * 0.28), this.sunburst, ...addMotes(this, tint, 10)]).setDepth(SUNLIGHT_DEPTH);
    return [...addSkyLight(this, tint, -2.9, -1.4), addVignette(this, 0.12).setDepth(SUNLIGHT_DEPTH - 1), this.sunlight];
  }

  /** One yard per player, each with its own model and view. */
  private createVersus(seed: number, obstacleSeed: number): void {
    const styles = session.players.slice(0, session.playerCount).map((p) => yardStyleFor(p.raccoon));
    this.yards = this.setStatics([lineGroundY(gardenGrid(yardLeft(styles.length, 0)))], (layers) => drawYards(layers, styles));
    // one clothes sequence for everybody (or one per player), see SAME_CLOTHES_FOR_ALL;
    // obstacles hit every yard the same way (or one random yard each time), see SAME_OBSTACLES_FOR_ALL
    this.players = this.yards.map((yard, i) => {
      const clothesRng = new Rng(SAME_CLOTHES_FOR_ALL ? seed : seed + i * 7919);
      const hitRng = new Rng(SAME_OBSTACLES_FOR_ALL ? obstacleSeed : obstacleSeed + i * 7919);
      const model = new YardModel(clothesRng, hitRng, session.tempo, yard.lineSlots, this.options.puddles && !this.ploughs, SEASON_RULES[this.season].dryRate);
      return { model, view: new YardView(this, model, yard, session.players[i].raccoon) };
    });
  }

  /** One shared house and garden; the obstacles only see the garden (as one yard). */
  private createCoop(seed: number, obstacleSeed: number): void {
    const grid = gardenGrid(coopLeft(), COOP_COLS, COOP_ROWS);
    const lineYs = Array.from({ length: COOP_TEAMS[activePlayerCount()].lines }, (_, k) => coopLineGroundY(grid, k));
    const anchors = this.setStatics(lineYs, drawCoopScene);
    anchors.walls.forEach((wall) => addPiece(this, wall));
    this.yards = [anchors.fx];
    const model = new CoopModel(new Rng(seed), new Rng(obstacleSeed), session.tempo, this.options.puddles && !this.ploughs, SEASON_RULES[this.season].dryRate, activePlayerCount());
    const raccoons = model.players.map((_, i) => session.players[i].raccoon);
    this.coop = { model, view: new CoopView(this, model, anchors, raccoons) };
  }

  update(_time: number, delta: number): void {
    this.wind.update(delta);
    this.clouds.update(delta, this.wind.cloudPush);
    this.sun.update(delta);
    this.sunburst.setAlpha(Phaser.Math.Clamp(this.sun.out, 0, 1));
    this.drift.update(delta);
    const sunny = this.yards.some((_, i) => this.lineOf(i).raining) ? 0 : 1;
    this.sunlight.alpha += Phaser.Math.Clamp(sunny - this.sunlight.alpha, -delta / LIGHT_FADE_MS, delta / LIGHT_FADE_MS);
    if (this.ended || isUpright()) return;

    const dt = (Math.min(delta, 100) / 1000) * this.timeScale;
    if (this.spinning) {
      this.inputs.forEach((input) => input.poll(dt)); // keys pressed meanwhile don't count
      this.hud?.update(this.scores(), this.timeLeft);
      return;
    }
    if (this.rainbowLeft > 0 && (this.rainbowLeft -= dt) <= 0) this.setRainbow(false);
    for (const e of this.obstacles.update(dt)) this.handleObstacle(e);
    const busInStreet = this.obstacleFx.roadBlocked || !!this.coop?.view.busInStreet;
    this.traffic.paused = busInStreet;
    this.updatePlough(dt, busInStreet);
    for (const car of this.traffic.update(dt)) this.obstacleFx.addCar(car);
    this.obstacleFx.update(dt);
    if (this.coop) this.updateCoop(dt, this.coop);
    this.players.forEach(({ model, view }, i) => {
      const cmd = this.inputs[i].poll(dt);
      if (cmd.move && model.move(cmd.move)) audio.play('step');
      if (cmd.action) {
        const event = model.action();
        if (event) {
          view.showEvent(event);
          audio.play(YARD_SOUNDS[event.kind]);
        }
      }
      model.update(dt);
      for (const event of model.takeEvents()) {
        view.showEvent(event);
        audio.play(YARD_SOUNDS[event.kind]);
      }
      view.update(dt);
      this.showReady(i, view.guide.next);
    });
    const before = Math.ceil(this.timeLeft);
    this.timeLeft -= dt;
    const now = Math.ceil(this.timeLeft);
    if (now < before && now > 0 && now <= TIME_TICK_FROM) audio.play('tick');
    this.hud?.update(this.scores(), this.timeLeft);
    if (this.timeLeft <= 0) this.endMatch();
  }

  private endMatch(): void {
    this.ended = true;
    audio.play('timeUp');
    audio.stopAllLoops();
    this.scene.pause();
    this.scene.launch('Results', { scores: this.scores() });
  }

  private updateCoop(dt: number, { model, view }: CoopMatch): void {
    this.inputs.forEach((input, i) => {
      const cmd = input.poll(dt);
      if (cmd.move && model.move(i, cmd.move)) audio.play('step');
      if (cmd.action) model.action(i); // shown when it comes out of takeEvents below
    });
    model.update(dt);
    for (const event of model.takeEvents()) {
      view.showEvent(event);
      audio.play(COOP_SOUNDS[event.kind]);
    }
    view.update(dt);
    view.guides.forEach((guide, i) => this.showReady(i, guide.next));
  }

  /** Puts everything in its place, also behind the season wheel. */
  private showStart(): void {
    this.players.forEach(({ view }) => view.update(0));
    this.coop?.view.update(0);
    this.hud?.update(this.scores(), this.timeLeft);
  }

  /** A player's action button pulses while it would do something useful (for the kids it's enough to be there). */
  private showReady(i: number, next: NextTask | null): void {
    this.inputs[i].setReady(!!next?.ready && next.task.kind !== 'scare');
  }

  /** Points of each player, or the one team score in co-op. */
  private scores(): number[] {
    return this.coop ? [this.coop.model.score] : this.players.map((p) => p.model.score);
  }

  /** The drying line of a yard (the obstacles hit it); co-op has one. */
  private lineOf(i: number): ClothesLine {
    return this.modelOf(i).line;
  }

  private modelOf(i: number): YardModel | CoopModel {
    return this.coop ? this.coop.model : this.players[i].model;
  }

  private handleObstacle({ phase, obstacle }: ObstacleEvent): void {
    if (phase === 'warn') {
      const all = this.yards.map((_, i) => i);
      this.obstacleTargets = SAME_OBSTACLES_FOR_ALL ? all : [this.targetRng.pick(all)];
      const snow = obstacle.type === 'rain' && LOOK.snow;
      const kind = snow ? 'snow' : obstacle.type === 'wind' ? (obstacle.strength === 'light' ? 'windLight' : 'windStrong') : obstacle.type;
      const title = t(kind === 'friend' && this.obstacleTargets.length > 1 ? 'obstacle.friends' : `obstacle.${kind}`);
      const good = (HELP_OPTIONS as readonly string[]).includes(kind);
      this.asUi(() => this.banner.show(title, ICON[kind], !good, EVENT_BANNER_TIME));
      audio.play(obstacle.type === 'rain' && !snow ? 'thunder' : obstacle.type === 'sun' ? 'sun' : 'warning');
      this.obstacleTargets.forEach((i) => this.lineOf(i).threaten(threatTime(obstacle, session.tempo)));
      if (obstacle.type === 'ball') this.obstacleTargets.forEach((i) => (this.modelOf(i).gate.kids = true));
      this.obstacleFx.warn(obstacle, this.obstacleTargets);
      return;
    }
    const targets = this.obstacleTargets.map((i) => this.lineOf(i));
    if (phase === 'start') {
      this.obstacleFx.start(obstacle, this.obstacleTargets);
      if (obstacle.type === 'rain') {
        targets.forEach((m) => m.setRain(true));
        if (!LOOK.snow) audio.startLoop('rain'); // snow falls quietly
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
    if (obstacle.type === 'rain') {
      targets.forEach((m) => m.setRain(false));
      if (this.options.rainbow && SEASON_RULES[this.season].rainbow) this.setRainbow(true);
      if (this.ploughs) this.plough = { left: PLOUGH_DELAY, warned: false };
    }
    if (obstacle.type === 'wind') targets.forEach((m) => m.setWind('none'));
    if (obstacle.type === 'sun') {
      this.sun.hide();
      targets.forEach((m) => m.setSun(false));
    }
  }

  /** In winter the puddles are replaced by snow on the road and the plough that clears it. */
  private get ploughs(): boolean {
    return LOOK.snow && this.options.puddles;
  }

  /** The plough comes a few seconds after the snowfall, or after the bus has left the street; everybody is warned first. */
  private updatePlough(dt: number, busInStreet: boolean): void {
    this.farLaneClosed = Math.max(0, this.farLaneClosed - dt);
    if (this.plough && busInStreet) this.plough = { left: PLOUGH_DELAY, warned: false };
    else if (this.plough) {
      if (!this.plough.warned) {
        this.plough.warned = true;
        this.farLaneClosed = PLOUGH_DELAY + PLOUGH_LANE_GAP;
        this.yards.forEach((_, i) => this.lineOf(i).threaten(PLOUGH_DELAY + TRAFFIC_CROSS_TIME.far * SLOW_VEHICLE));
        this.asUi(() => this.banner.show(t('obstacle.plough'), ICON.plough, true, EVENT_BANNER_TIME));
        audio.play('warning');
      }
      this.plough.left -= dt;
      if (this.plough.left <= 0) {
        this.plough = null;
        this.obstacleFx.addPlough();
      }
    }
    this.traffic.farClosed = this.farLaneClosed > 0;
  }

  /** After the rain: for a while everybody gets more points for the laundry they hand in. */
  private setRainbow(on: boolean): void {
    this.rainbowLeft = on ? RAINBOW_DURATION : 0;
    this.yards.forEach((_, i) => (this.modelOf(i).deliverMultiplier = on ? RAINBOW_MULTIPLIER : 1));
    this.rainbow.show(on);
    this.clouds.hidden = on;
    if (!on) return;
    this.asUi(() => this.banner.show(t('obstacle.rainbow'), ICON.rainbow, false, EVENT_BANNER_TIME));
    audio.play('rainbow');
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
}
