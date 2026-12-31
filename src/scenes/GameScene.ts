import Phaser from 'phaser';
import { CLEAN_BASKET_CELL, COOP_COLS, COOP_GARDEN_COL, COOP_ROWS, COOP_TEAMS, GARDEN_COLS, GARDEN_ROWS, HELP_OPTIONS, PLOUGH_DELAY, PLOUGH_LANE_GAP, RACCOON_COLORS, RAINBOW_DURATION, RAINBOW_MULTIPLIER, SAME_CLOTHES_FOR_ALL, SAME_OBSTACLES_FOR_ALL, SEASON_RULES, SEASONS, SLOW_VEHICLE, TIME_TICK_FROM, TRAFFIC_CROSS_TIME, type DisasterType, type ObstacleOption, type ChainStage, type ObstacleType, type Season } from '../config';
import { randomSeed, Rng } from '../core/rng';
import { activeObstacles, activePlayerCount, optionAvailable, session } from '../core/session';
import { onViewChange } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { setMusicForMode } from '../audio/Music';
import { ChainFx, DownpourFx } from '../effects/ChainFx';
import { Clouds } from '../effects/Clouds';
import { DisasterFx } from '../effects/DisasterFx';
import { FoamFx } from '../effects/FoamFx';
import { PigeonFx } from '../effects/PigeonFx';
import { SnowFx } from '../effects/SnowFx';
import { SmogFx } from '../effects/SmogFx';
import { ObstacleFx } from '../effects/ObstacleFx';
import { Rainbow } from '../effects/Rainbow';
import { SeasonDrift } from '../effects/SeasonDrift';
import { Sun } from '../effects/Sun';
import { Wind } from '../effects/Wind';
import { FRIEND_ANIMALS, type FriendAnimal } from '../game/animals';
import type { Extras } from '../game/extras';
import type { Climate } from '../game/climate';
import { ChainReaction, type ChainEvent } from '../game/chain/ChainReaction';
import type { ChainHost } from '../game/chain/ChainYard';
import type { ClothesLine } from '../game/ClothesLine';
import { CoopModel, type CoopEvent } from '../game/CoopModel';
import { CoopView } from '../game/CoopView';
import { DisasterScheduler, YardDisaster, type DisasterEvent } from '../game/disasters';
import { Hud } from '../game/Hud';
import { KeyboardInput } from '../game/KeyboardInput';
import { ObstacleScheduler, threatTime, type Obstacle, type ObstacleEvent } from '../game/ObstacleScheduler';
import { Traffic } from '../game/Traffic';
import { seasonTraffic } from '../game/vehicles';
import type { PlayerInput } from '../game/PlayerInput';
import type { NextTask } from '../game/tasks';
import { TouchInput } from '../game/TouchInput';
import { isStationCell, YardModel, type CellPos, type YardEvent } from '../game/YardModel';
import { YardView } from '../game/YardView';
import { t } from '../i18n';
import type { Sfx } from '../audio/AudioEngine';
import { bakeLayers, bakeStatic } from '../scene/bake';
import { addPiece } from '../scene/pieces';
import { coopCrater, coopLeft, coopLineGroundY, drawCoopScene } from '../scene/drawCoop';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { addMotes, addSkyLight, addSunbeams, addVignette, LIGHT } from '../effects/light';
import { drawYards, FRONT_LAYER_Y, lineGroundY, versusCrater, type YardAnchors, type YardLayers } from '../scene/drawYard';
import { gardenGrid, type GardenGrid, type Point } from '../scene/gardenGrid';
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
import { addChainButton } from '../ui/chainButton';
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
  pay: 'take',
  bread: 'pickUp',
  hide: 'load',
  goIn: 'load',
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
  pay: 'take',
  bread: 'pickUp',
  jacket: 'pickUp',
  freeze: 'freeze',
  grab: 'unhang',
  thaw: 'washDone',
};

// the part of the world that must be seen: from the roofs (co-op: the treetops) down to the first lane of the street
const FIELD_ABOVE_YARD = { versus: 250, coop: 195 };
const FIELD_BELOW_FENCE = 45;
const FIELD_MARGIN = 26; // beside the yards
const EVENT_BANNER_TIME = 4; // s
const DLC_BANNER_TIME = 6; // s: there is a sentence to read

/** The co-op match: one shared house and garden, two raccoons. */
interface CoopMatch {
  model: CoopModel;
  view: CoopView;
}

interface PlayerSlot {
  model: YardModel;
  view: YardView;
}

const SUN_AFTER_RAIN = 5000; // ms the sun shines after a chain's downpour

const CHAIN_SOUNDS: Record<ChainStage, Sfx> = { dogs: 'bark', gorilla: 'roar', gardener: 'whistle', downpour: 'thunder', turbo: 'rainbow', cows: 'moo', ufo: 'ufo' };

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
  /** Takes the house out of the picture, once the UFO has shot it. */
  private ruinScenery!: () => void;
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
  private disasters!: DisasterScheduler;
  private disasterFx!: DisasterFx;
  private disasterSeed = 0;
  /** The disaster in progress in each yard (empty: none). */
  private struck: YardDisaster[] = [];
  /** Only with the Cracow DLC. */
  private smog: SmogFx | null = null;
  /** Only with the winter DLC. */
  private snow: SnowFx | null = null;
  /** Pictures of the DLC things that happen in each yard. */
  private extraFx: { update(dt: number): void }[] = [];
  private targetRng!: Rng;
  private chain!: ChainReaction;
  /** Pictures of the chain reaction, one per yard while it runs. */
  private chainFx: ChainFx[] = [];
  private downpour!: DownpourFx;
  /** The test button started a chain: it runs even with the DLC off. */
  private chainForced = false;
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
    this.smog = null;
    this.snow = this.climate.winter ? new SnowFx(this) : null;
    this.hud = undefined;
    this.inputs = [];
    this.uiParts = [];
    this.fitScreen();
    const seed = randomSeed();
    this.season = session.dlc.winter ? 'winter' : session.season === 'random' ? new Rng(seed ^ 0x2c1b3c6d).pick(SEASONS) : session.season;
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
    this.disasterSeed = obstacleSeed + 4;
    this.disasters = new DisasterScheduler(new Rng(this.disasterSeed));
    this.disasterFx = new DisasterFx(this, this.disasterGrids);
    this.struck = [];
    this.extraFx = this.createExtraFx();
    this.chain = new ChainReaction(obstacleSeed + 6, () => this.chainHosts(), session.durationMin * 60);
    this.chainFx = [];
    this.chainForced = false;
    this.downpour = new DownpourFx(this);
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
    this.announceDlc();
    this.spinning = session.season === 'random' && !session.dlc.winter;
    if (this.spinning) this.scene.launch('SeasonWheel', { season: this.season, done: () => (this.spinning = false) });
    onViewChange(this, () => {
      this.fitScreen();
      this.sun.place(1 / this.layout.zoom); // the same size on every screen
      this.rainbow.place();
      this.redrawStatics();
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
      if (session.dlc.chain) this.uiParts.push(addChainButton(this, w - safe.right - 74 * hud, safe.top + 250 * hud, hud));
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

  private redrawStatics(): void {
    this.statics.forEach((rt) => rt.destroy());
    this.statics = this.drawStatics();
  }

  /** What the DLC do to everything outdoors. */
  private get climate(): Climate {
    return { smog: session.dlc.cracow, winter: session.dlc.winter };
  }

  /** The DLC visitors; the same seed brings them to every yard at the same time. */
  private extras(obstacleSeed: number): Extras {
    return { pigeons: session.dlc.pigeons, foam: session.dlc.foam, seed: obstacleSeed + 5 };
  }

  /** Every yard shows its own; the first one speaks for all of them. */
  private createExtraFx(): { update(dt: number): void }[] {
    const announce = (title: string, info: string, icon: string) => this.asUi(() => this.banner.show(title, icon, true, DLC_BANNER_TIME, info));
    return this.yards.flatMap(({ lineSlots }, i) => {
      const { pigeons, foam } = this.modelOf(i);
      const grid = this.disasterGrids[i];
      return [
        ...(pigeons ? [new PigeonFx(this, pigeons, grid, () => this.pigeonTargets(i), () => i === 0 && announce(t('pigeons.title'), t('pigeons.info'), ICON.pigeon))] : []),
        ...(foam ? [new FoamFx(this, foam, grid, () => i === 0 && announce(t('foam.title'), t('foam.info'), ICON.foam))] : []),
      ];
    });
  }

  /** The middle of every piece on the line and of every basket the pigeons can hit; empty places don't count. */
  private pigeonTargets(i: number): { x: number; y: number }[] {
    const grid = this.disasterGrids[i];
    const slots = this.lineOf(i).slots;
    const targets = this.yards[i].lineSlots.filter((_, k) => slots[k].item).map((s) => ({ x: s.pegX, y: s.pegY + 36 }));
    if (this.coop) {
      const { model } = this.coop;
      const outdoors = model.outdoors();
      for (const { pos, carrying } of model.players) {
        if (carrying.length === 0 || !outdoors.includes(pos)) continue;
        const { x, y } = grid.cellCenter(pos.col, pos.row);
        targets.push({ x, y: y - 145 });
      }
    } else if (this.players[i].model.cleanBasket.length > 0) {
      const { x, y } = grid.cellCenter(...CLEAN_BASKET_CELL);
      targets.push({ x, y: y - 48 });
    }
    return targets;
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
    const styles = session.players.slice(0, session.playerCount).map((p) => ({ ...yardStyleFor(p.raccoon) }));
    this.ruinScenery = () => {
      styles.forEach((style) => (style.ruined = true));
      this.redrawStatics();
    };
    this.yards = this.setStatics([lineGroundY(gardenGrid(yardLeft(styles.length, 0)))], (layers) => drawYards(layers, styles));
    // one clothes sequence for everybody (or one per player), see SAME_CLOTHES_FOR_ALL;
    // obstacles hit every yard the same way (or one random yard each time), see SAME_OBSTACLES_FOR_ALL
    this.players = this.yards.map((yard, i) => {
      const clothesRng = new Rng(SAME_CLOTHES_FOR_ALL ? seed : seed + i * 7919);
      const hitRng = new Rng(SAME_OBSTACLES_FOR_ALL ? obstacleSeed : obstacleSeed + i * 7919);
      const model = new YardModel(clothesRng, hitRng, session.tempo, yard.lineSlots, this.options.puddles && !this.ploughs, SEASON_RULES[this.season].dryRate, this.climate, this.extras(obstacleSeed));
      return { model, view: new YardView(this, model, yard, session.players[i].raccoon, this.climate.winter) };
    });
    if (this.climate.smog) this.smog = new SmogFx(this, null);
  }

  /** One shared house and garden; the obstacles only see the garden (as one yard). */
  private createCoop(seed: number, obstacleSeed: number): void {
    const grid = gardenGrid(coopLeft(), COOP_COLS, COOP_ROWS);
    const lineYs = Array.from({ length: COOP_TEAMS[activePlayerCount()].lines }, (_, k) => coopLineGroundY(grid, k));
    let ruined = false;
    const anchors = this.setStatics(lineYs, (layers, lines) => drawCoopScene(layers, lines, ruined));
    const walls = anchors.walls.map((wall) => addPiece(this, wall));
    this.ruinScenery = () => {
      ruined = true;
      this.redrawStatics();
      walls.forEach((wall) => wall.destroy());
      this.coop!.view.ruinHouse();
      this.snow?.keepOut([]); // it snows where the house was
      this.smog?.coverHouse();
    };
    this.yards = [anchors.fx];
    const model = new CoopModel(new Rng(seed), new Rng(obstacleSeed), session.tempo, this.options.puddles && !this.ploughs, SEASON_RULES[this.season].dryRate, activePlayerCount(), this.climate, this.extras(obstacleSeed));
    const raccoons = model.players.map((_, i) => session.players[i].raccoon);
    this.coop = { model, view: new CoopView(this, model, anchors, raccoons, this.climate.winter) };
    if (this.climate.smog) this.smog = new SmogFx(this, anchors.house);
    this.snow?.keepOut(anchors.house);
  }

  update(_time: number, delta: number): void {
    this.wind.update(delta);
    this.clouds.update(delta, this.wind.cloudPush);
    this.sun.update(delta);
    this.smog?.update(delta / 1000);
    this.snow?.update(delta / 1000);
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
    this.updateChain(dt);
    for (const e of this.obstacles.update(dt)) this.handleObstacle(e);
    const busInStreet = this.obstacleFx.roadBlocked || !!this.coop?.view.busInStreet;
    this.traffic.paused = busInStreet;
    this.updatePlough(dt, busInStreet);
    for (const car of this.traffic.update(dt)) this.obstacleFx.addCar(car);
    this.obstacleFx.update(dt);
    this.updateDisasters(dt);
    this.extraFx.forEach((fx) => fx.update(dt));
    if (this.coop) this.updateCoop(dt, this.coop);
    this.players.forEach(({ model, view }, i) => {
      const input = this.inputs[i].poll(dt);
      const lawn = this.chain.yards[i];
      const cmd = lawn?.filter(0, input) ?? input;
      if (cmd.move && model.move(cmd.move)) {
        lawn?.stepped(0, model.player);
        audio.play('step');
      }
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
      const raw = input.poll(dt);
      const lawn = this.chain.yards[0];
      const cmd = lawn?.filter(i, raw) ?? raw;
      if (cmd.move && model.move(i, cmd.move)) {
        lawn?.stepped(i, model.players[i].pos);
        audio.play('step');
      }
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

  /** At the start: what to do about the frost or the smog (the winter comes first: there the raccoons must act). */
  private announceDlc(): void {
    const dlc = session.dlc.winter ? 'winter' : session.dlc.cracow ? 'cracow' : null;
    if (dlc) this.asUi(() => this.banner.show(t(`dlc.${dlc}`), dlc === 'winter' ? ICON.snow : ICON.smog, true, DLC_BANNER_TIME, t(`dlcInfo.${dlc}`)));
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

  /** The chain reaction's view of each yard: its lawn and the raccoons on it. */
  private chainHosts(): ChainHost[] {
    const lawn = (col: number, cols: number, rows: number): CellPos[] =>
      Array.from({ length: cols * rows }, (_, i) => ({ col: col + (i % cols), row: Math.floor(i / cols) }));
    if (this.coop) {
      const { model } = this.coop;
      return [{
        // once the house is gone the ready basket stands on the lawn
        lawn: lawn(COOP_GARDEN_COL, COOP_COLS - COOP_GARDEN_COL, COOP_ROWS).filter((c) => !model.houseGone || c.col !== model.readyCell[0] || c.row !== model.readyCell[1]),
        cols: [COOP_GARDEN_COL, COOP_COLS - 1],
        players: () => model.players.flatMap((p, id) => (p.pos.col >= COOP_GARDEN_COL ? [{ id, pos: p.pos }] : [])),
        canStep: (from, dir) => model.canStep(from, dir),
        step: (player, dir) => model.move(player, dir),
        setRain: (on) => model.line.setRain(on),
      }];
    }
    return this.players.map(({ model }) => ({
      lawn: lawn(0, GARDEN_COLS, GARDEN_ROWS).filter((c) => !isStationCell(c.col, c.row)),
      cols: [0, GARDEN_COLS - 1],
      players: () => (model.indoors ? [] : [{ id: 0, pos: model.player }]),
      canStep: (from, dir) => model.canStep(from, dir),
      step: (_, dir) => model.move(dir),
      setRain: (on) => model.setRain(on),
    }));
  }

  /** The spot on a yard's house that the UFO's laser hits. */
  private houseTarget(i: number): Point {
    if (this.coop) {
      const wall = this.disasterGrids[0].corner(2.5, 0);
      return { x: wall.x, y: wall.y - 125 };
    }
    const { door } = this.yards[i];
    return { x: door.x + door.w / 2 + 70 + Phaser.Math.Between(-55, 55), y: door.y + door.h - 190 };
  }

  private craterAt(i: number): Point {
    return this.coop ? coopCrater(this.disasterGrids[0]) : versusCrater(this.yards[i].grid);
  }

  /** The laser hit: the house goes, in every yard, and no new laundry comes. */
  private destroyHouses(): void {
    this.yards.forEach((_, i) => this.modelOf(i).destroyHouse());
    this.disasters.ban('locusts'); // nowhere to hide from them
    this.asUi(() => this.banner.show(t('chain.ruined'), ICON.chain, true, DLC_BANNER_TIME, t('chainInfo.ruined')));
    this.ruinScenery();
    this.cameras.main.flash(250, 255, 227, 154);
    this.cameras.main.shake(900, 0.014);
  }

  private updateChain(dt: number): void {
    const enabled = session.dlc.chain || this.chainForced;
    // once it's due, the usual troubles wait until it's over
    this.obstacles.hold = this.disasters.hold = enabled && this.chain.due;
    const clear = !this.modelOf(0).houseGone && this.obstacles.idle && this.disasters.idle && !this.plough && this.players.every((p) => !p.model.friend);
    for (const e of this.chain.update(dt, enabled, clear, this.timeLeft)) this.handleChain(e);
    this.chain.yards.forEach((yard, i) => {
      for (const e of yard.takeEvents()) {
        this.chainFx[i].show(e);
        if (i > 0) continue; // the yards sound alike: one of them is enough
        if (e.kind === 'dig' || e.kind === 'sow') audio.play('putDown');
        else if (e.kind === 'splat') audio.play('splat');
        else if (e.kind === 'chomp') audio.play('chomp');
        else if (e.kind === 'shoo') audio.play('whistle');
        else if (e.kind === 'stun') audio.play('ball');
        else if (e.kind === 'beam') audio.play('ufo');
        else if (e.kind === 'mark') audio.play('warning');
        else if (e.kind === 'laser') {
          audio.play('laser');
          this.destroyHouses();
        }
      }
    });
    const grid = this.disasterGrids;
    const points = (i: number) => (this.coop ? this.coop.model.players.map((p) => p.pos) : [this.players[i].model.player]).map((p) => grid[i].corner(p.col + 0.5, p.row + 0.5));
    this.chainFx.forEach((fx, i) => fx.update(dt, points(i)));
    this.downpour.update(dt);
  }

  private handleChain(e: ChainEvent): void {
    if (e.phase === 'open') {
      this.chainFx = this.chain.yards.map((yard, i) => new ChainFx(this, yard, this.disasterGrids[i], this.houseTarget(i), this.craterAt(i)));
      this.chain.yards.forEach((yard, i) => (this.modelOf(i).terrain = yard));
    } else if (e.phase === 'close') {
      this.chainFx.forEach((fx) => fx.destroy());
      this.chainFx = [];
      this.yards.forEach((_, i) => (this.modelOf(i).terrain = null));
      this.chainForced = false;
      this.downpour.on = false;
      audio.stopLoop('rain');
    } else if (e.phase === 'warn') {
      this.asUi(() => this.banner.show(t(`chain.${e.stage}`), ICON.chain, e.stage !== 'turbo', EVENT_BANNER_TIME, t(`chainInfo.${e.stage}`)));
      audio.play(CHAIN_SOUNDS[e.stage]);
    } else if ('stage' in e && e.stage === 'downpour') {
      const pouring = e.phase === 'start';
      this.downpour.on = pouring;
      if (pouring) return audio.startLoop('rain');
      audio.stopLoop('rain');
      audio.play('sun');
      this.sun.shine();
      this.time.delayedCall(SUN_AFTER_RAIN, () => this.sun.hide());
    }
  }

  /** Starts the chain reaction from a stage (the test button and the dev API). */
  forceChain(stage: ChainStage): void {
    this.chainForced = true;
    this.downpour.on = false;
    audio.stopLoop('rain');
    this.chain.force(stage);
  }

  /** Where everything is, in the cells the models use (co-op: the house too). */
  private get disasterGrids(): GardenGrid[] {
    return this.coop ? [gardenGrid(coopLeft(), COOP_COLS, COOP_ROWS)] : this.yards.map((y) => y.grid);
  }

  private updateDisasters(dt: number): void {
    for (const e of this.disasters.update(dt, session.dlc.disasters)) this.handleDisaster(e);
    this.struck.forEach((disaster, i) => {
      for (const mishap of disaster.update(dt)) this.disasterFx.mishap(i, mishap);
    });
    this.disasterFx.update(dt, this.struck.map((d) => d.neighbour?.pos ?? null));
  }

  private handleDisaster({ phase, type }: DisasterEvent): void {
    if (phase === 'warn') {
      this.asUi(() => this.banner.show(t(`disaster.${type}`), ICON.disaster, true, DLC_BANNER_TIME, t(`disasterInfo.${type}`)));
      this.disasterFx.warn(type);
    } else if (phase === 'start') {
      const count = this.yards.length;
      this.struck = this.yards.map((_, i) => new YardDisaster(type, this.modelOf(i), new Rng(this.disasterSeed + 1), (i + 0.5) / count));
      this.disasterFx.start(type);
    } else {
      this.struck.forEach((disaster) => disaster.end());
      this.struck = [];
      this.disasterFx.end();
    }
  }

  /** Starts a disaster right away (dev API). */
  forceDisaster(type: DisasterType): void {
    this.disasters.force(type);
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
