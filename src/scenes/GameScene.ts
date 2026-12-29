import Phaser from 'phaser';
import { CLEAN_BASKET_CELL, COOP_COLS, COOP_ROWS, HELP_OPTIONS, RACCOON_COLORS, SAME_CLOTHES_FOR_ALL, SAME_OBSTACLES_FOR_ALL, TIME_TICK_FROM, type DisasterType, type ObstacleOption, type ObstacleType } from '../config';
import { randomSeed, Rng } from '../core/rng';
import { activeObstacles, activePlayerCount, optionAvailable, saveSession, session } from '../core/session';
import { onViewChange, VIEW } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { setMusicForMode } from '../audio/Music';
import { Clouds } from '../effects/Clouds';
import { DisasterFx } from '../effects/DisasterFx';
import { FoamFx } from '../effects/FoamFx';
import { PigeonFx } from '../effects/PigeonFx';
import { SnowFx } from '../effects/SnowFx';
import { SmogFx } from '../effects/SmogFx';
import { ObstacleFx } from '../effects/ObstacleFx';
import { Sun } from '../effects/Sun';
import { Wind } from '../effects/Wind';
import { FRIEND_ANIMALS, type FriendAnimal } from '../game/animals';
import type { Extras } from '../game/extras';
import type { Climate } from '../game/climate';
import type { ClothesLine } from '../game/ClothesLine';
import { CoopModel, type CoopEvent } from '../game/CoopModel';
import { CoopView } from '../game/CoopView';
import { DisasterScheduler, YardDisaster, type DisasterEvent } from '../game/disasters';
import { Hud } from '../game/Hud';
import { KeyboardInput } from '../game/KeyboardInput';
import { ObstacleScheduler, threatTime, type Obstacle, type ObstacleEvent } from '../game/ObstacleScheduler';
import { Traffic } from '../game/Traffic';
import { CAR_PAINTS } from '../game/textures';
import type { PlayerInput } from '../game/PlayerInput';
import { Lessons } from '../game/Lessons';
import { nextTask, type NextTask, type TaskSource } from '../game/tasks';
import { TouchInput } from '../game/TouchInput';
import { YardModel, type YardEvent } from '../game/YardModel';
import { YardView } from '../game/YardView';
import { t } from '../i18n';
import type { Sfx } from '../audio/AudioEngine';
import { bakeLayers, bakeStatic } from '../scene/bake';
import { addPiece } from '../scene/pieces';
import { coopLeft, coopLineGroundY, drawCoopScene } from '../scene/drawCoop';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { drawYards, FRONT_LAYER_Y, lineGroundY, type YardAnchors, type YardLayers } from '../scene/drawYard';
import { gardenGrid, type GardenGrid } from '../scene/gardenGrid';
import { layoutGame, toScreenX, type GameLayout } from '../scene/gameLayout';
import { CELL_W, FENCE_Y, YARD_BACK_Y, YARD_SHEAR, YARD_WIDTH, yardLeft } from '../scene/layout';
import { snowPalette } from '../scene/palette';
import { drawStreet } from '../scene/drawStreet';
import { yardStyleFor } from '../scene/yardStyle';
import { EventBanner } from '../ui/EventBanner';
import { HintPlate } from '../ui/HintPlate';
import { ICON } from '../ui/icons';
import { isUpright } from '../ui/rotateHint';
import { createKeyHint } from '../ui/keyHint';
import { TutorialChoice } from '../ui/TutorialChoice';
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
const GOAL_TIME = 6; // s the goal of the game is shown at the start
const EVENT_INFO_TIME = 5; // s an event's explanation stays
const SUN_BESIDE_CHIP = 110; // screen px

/** The co-op match: one shared house and garden, two raccoons. */
interface CoopMatch {
  model: CoopModel;
  view: CoopView;
}

interface PlayerSlot {
  model: YardModel;
  view: YardView;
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
  private hud?: Hud;
  /** Controls of each player; rebuilt with the rest of the UI when the screen changes its shape. */
  private inputs: PlayerInput[] = [];
  private layout!: GameLayout;
  /** Shows everything that doesn't belong to the world; never moves or zooms. */
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private buildingUi = false;
  private hints: HintPlate[] = [];
  private banner!: EventBanner;
  /** Shown before the match, until the first player decides about the tutorial. */
  private choice: TutorialChoice | null = null;
  private asking = false;
  /** Which instructions are still to be shown; null without the tutorial. */
  private lessons: Lessons | null = null;
  private uiParts: { destroy(): void }[] = [];
  private drawStatics!: () => Phaser.GameObjects.RenderTexture[];
  private statics: Phaser.GameObjects.RenderTexture[] = [];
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
  /** Yards affected by the obstacle in progress. */
  private obstacleTargets: number[] = [];

  constructor() {
    super('Game');
  }

  /** `ask`: a new match from the menu asks about the tutorial; "Play again" goes on as before. */
  init(data: { ask?: boolean }): void {
    this.asking = !!data.ask;
    if (this.asking) this.lessons = null;
    this.choice = null;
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
    this.clouds = new Clouds(this, -2);
    this.sun = new Sun(this);
    this.placeSun();
    const seed = randomSeed();
    const obstacleSeed = (seed ^ 0x5bd1e995) >>> 0;
    if (session.mode === 'coop') this.createCoop(seed, obstacleSeed);
    else this.createVersus(seed, obstacleSeed);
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
      covered: (i) => this.lineOf(i).covered,
      ballHit: (i) => this.lineOf(i).ballHit(),
      guarded: (i) => (this.coop ? this.coop.model.players.map((p) => p.pos) : [this.players[i].model.player]).some((p) => this.modelOf(i).gate.isOutside(p)),
      kidsScared: (i) => this.modelOf(i).scareKids(),
      kidsKicked: (i) => (this.modelOf(i).gate.kids = false),
    });
    this.disasterSeed = obstacleSeed + 4;
    this.disasters = new DisasterScheduler(new Rng(this.disasterSeed));
    this.disasterFx = new DisasterFx(this, this.disasterGrids);
    this.struck = [];
    this.extraFx = this.createExtraFx();
    this.timeLeft = session.durationMin * 60;
    this.ended = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.inputs.forEach((input) => input.destroy());
      audio.stopAllLoops();
    });

    this.buildUi();
    this.showStart();
    onViewChange(this, () => {
      this.fitScreen();
      this.placeSun();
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

  /** One player: the sun shines between the score and the roof; otherwise by the left edge of the screen. */
  private placeSun(): void {
    const { hud, zoom } = this.layout;
    this.sun.place(VIEW.left + (activePlayerCount() === 1 ? SUN_BESIDE_CHIP + 290 * hud : SUN_BESIDE_CHIP) / zoom);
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
        this.uiParts.push(createKeyHint(this, spot.keys.x, spot.keys.y, i, 1.1 * hud).setAlpha(0.9).setDepth(1400));
        return new KeyboardInput(this, i);
      });
      this.hints = spots.map((spot, i) => new HintPlate(this, spot, hud, i, RACCOON_COLORS[session.players[i].raccoon]));
      this.banner = new EventBanner(this, this.layout, !coop && spots.length > 1);
      this.uiParts.push(...this.hints, this.banner);
      // a chip above each yard; a single player's chip goes to the corner, clear of the roof
      const chipX = ({ grid }: YardAnchors) => (this.yards.length === 1 ? 0 : toScreenX(this.layout, grid.corner(grid.cols / 2, 0).x));
      const chips = coop ? [] : this.yards.map((y, i) => ({ x: chipX(y), raccoon: session.players[i].raccoon }));
      this.hud?.destroy();
      this.hud = new Hud(this, chips, this.layout, coop, this.hud?.lit);
      this.uiParts.push({ destroy: addSettingsButton(this, { x: w - safe.right - 74 * hud, y: safe.top + 60 * hud, scale: hud }) });
      if (this.asking) {
        const { raccoon, controls } = session.players[0];
        this.choice = new TutorialChoice(this, this.layout, { raccoon, controls, shared: spots.length > 1 }, this.choice?.tutorial ?? !session.tutorialSeen);
        this.uiParts.push(this.choice);
      }
    });
  }

  /**
   * Draws the static layers once into textures (see scene/bake.ts): sky, then clouds, then hills/street/yards.
   * The drying line and the front fence get their own layers at their ground y, so characters sort between them.
   * Called again when the screen changes its shape; the anchors stay the same then.
   */
  private setStatics<T>(lineY: number, draw: (layers: YardLayers) => T): T {
    let anchors!: T;
    this.drawStatics = () => {
      const melt = this.climate.winter ? snowPalette() : null;
      const { result, textures } = bakeLayers(this, [-1, lineY, FRONT_LAYER_Y], ([ground, line, front]) => {
        drawHills(ground);
        drawStreet(ground);
        return draw({ ground, line, front });
      });
      anchors = result;
      const sky = bakeStatic(this, (g) => drawSky(g), -3);
      melt?.();
      return [sky, ...textures];
    };
    this.statics = this.drawStatics();
    return anchors;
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
    const announce = (title: string, info: string, icon: string) => this.asUi(() => this.banner.show(title, info, icon, true, EVENT_INFO_TIME));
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

  /** One yard per player, each with its own model and view. */
  private createVersus(seed: number, obstacleSeed: number): void {
    const styles = session.players.slice(0, session.playerCount).map((p) => yardStyleFor(p.raccoon));
    this.yards = this.setStatics(lineGroundY(gardenGrid(yardLeft(styles.length, 0))), (layers) => drawYards(layers, styles));
    // one clothes sequence for everybody (or one per player), see SAME_CLOTHES_FOR_ALL;
    // obstacles hit every yard the same way (or one random yard each time), see SAME_OBSTACLES_FOR_ALL
    this.players = this.yards.map((yard, i) => {
      const clothesRng = new Rng(SAME_CLOTHES_FOR_ALL ? seed : seed + i * 7919);
      const hitRng = new Rng(SAME_OBSTACLES_FOR_ALL ? obstacleSeed : obstacleSeed + i * 7919);
      const model = new YardModel(clothesRng, hitRng, session.tempo, yard.lineSlots, session.obstacles.puddles, this.climate, this.extras(obstacleSeed));
      return { model, view: new YardView(this, model, yard, session.players[i].raccoon, this.climate.winter) };
    });
    if (this.climate.smog) this.smog = new SmogFx(this, null);
  }

  /** One shared house and garden; the obstacles only see the garden (as one yard). */
  private createCoop(seed: number, obstacleSeed: number): void {
    const anchors = this.setStatics(coopLineGroundY(gardenGrid(coopLeft(), COOP_COLS, COOP_ROWS)), drawCoopScene);
    anchors.walls.forEach((wall) => addPiece(this, wall));
    this.yards = [anchors.fx];
    const model = new CoopModel(new Rng(seed), new Rng(obstacleSeed), session.tempo, activeObstacles().puddles, this.climate, this.extras(obstacleSeed));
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
    if (this.ended || isUpright()) return;

    const dt = (Math.min(delta, 100) / 1000) * this.timeScale;
    if (this.choice) {
      this.hud?.update(this.scores(), this.timeLeft); // it may have been rebuilt
      this.waitForChoice(dt, this.choice);
      return;
    }
    for (const e of this.obstacles.update(dt)) this.handleObstacle(e);
    this.traffic.paused = this.obstacleFx.roadBlocked || !!this.coop?.view.busInStreet; // a school bus stands in the street
    for (const car of this.traffic.update(dt)) this.obstacleFx.addCar(car);
    this.obstacleFx.update(dt);
    this.updateDisasters(dt);
    this.extraFx.forEach((fx) => fx.update(dt));
    if (this.coop) this.updateCoop(dt, this.coop);
    this.players.forEach(({ model, view }, i) => {
      const cmd = this.inputs[i].poll(dt);
      if (cmd.move && model.move(cmd.move)) audio.play('step');
      if (cmd.action) {
        const next = nextTask(model, 0);
        const event = model.action();
        if (event) {
          this.learn(i, next, event.kind);
          view.showEvent(event);
          audio.play(YARD_SOUNDS[event.kind]);
        } else this.hints[i].nudge();
      }
      model.update(dt);
      for (const event of model.takeEvents()) {
        if (event.kind === 'scare') this.learn(i, null, 'scare');
        view.showEvent(event);
        audio.play(YARD_SOUNDS[event.kind]);
      }
      view.update(dt);
      this.showHint(i, model, view.guide.next, dt);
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
      if (!cmd.action) return;
      const next = nextTask(model, i);
      const event = model.action(i); // shown when it comes out of takeEvents below
      if (event) this.learn(i, next, event.kind);
      else this.hints[i].nudge();
    });
    model.update(dt);
    for (const event of model.takeEvents()) {
      if (event.kind === 'scare') this.learn(event.player, null, 'scare');
      view.showEvent(event);
      audio.play(COOP_SOUNDS[event.kind]);
    }
    view.update(dt);
    view.guides.forEach((guide, i) => this.showHint(i, model, guide.next, dt, i));
  }

  /** Puts everything in its place, also behind the question about the tutorial. */
  private showStart(): void {
    this.players.forEach(({ view }) => view.update(0));
    this.coop?.view.update(0);
    this.hud?.update(this.scores(), this.timeLeft);
  }

  /** Before the match: only the first player's controls count. */
  private waitForChoice(dt: number, choice: TutorialChoice): void {
    const [first] = this.inputs.map((input) => input.poll(dt));
    choice.input(first);
    if (choice.result === null) return;
    this.asking = false;
    this.choice = null;
    this.uiParts = this.uiParts.filter((part) => part !== choice);
    choice.destroy();
    if (!choice.result) {
      // the winter comes first: there the raccoons must do something about it
      const dlc = session.dlc.winter ? 'winter' : session.dlc.cracow ? 'cracow' : null;
      if (dlc) this.asUi(() => this.banner.show(t(`dlc.${dlc}`), t(`dlcInfo.${dlc}`), dlc === 'winter' ? ICON.snow : ICON.smog, true, GOAL_TIME));
      return;
    }
    this.lessons = new Lessons();
    session.tutorialSeen = true;
    saveSession();
    this.asUi(() => this.banner.show(t('goal.title'), t(`goal.${session.mode}`), null, false, GOAL_TIME));
  }

  /** The player has done something: no more instructions about it. */
  private learn(i: number, next: NextTask | null, kind: YardEvent['kind'] | CoopEvent['kind']): void {
    if (kind === 'cover' || kind === 'uncover' || kind === 'openGate' || kind === 'scare') this.lessons?.learn(i, kind);
    else if (next?.ready && kind !== 'putBack' && kind !== 'putDown' && kind !== 'closeGate') this.lessons?.learn(i, next.task.kind);
  }

  /** The tutorial says in words what the nearest arrow shows, or why there is nothing to do yet; each thing until it's learned. */
  private showHint(i: number, source: TaskSource, next: NextTask | null, dt: number, player = 0): void {
    const press = !!next?.ready && next.task.kind !== 'scare'; // for the kids it's enough to be there
    this.inputs[i].setReady(press);
    const wait = source.waiting(player);
    if (!this.lessons?.wants(i, next?.task.kind ?? wait)) this.hints[i].hide();
    else if (next) this.hints[i].show(t(`do.${next.task.kind}`), press ? 'press' : 'go');
    else {
      this.hints[i].show(t(`wait.${wait}`), 'wait');
      this.lessons.wait(i, wait, dt);
    }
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
      this.asUi(() => this.banner.show(t(`disaster.${type}`), t(`disasterInfo.${type}`), ICON.disaster, true, EVENT_INFO_TIME));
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
      const kind = obstacle.type === 'wind' ? (obstacle.strength === 'light' ? 'windLight' : 'windStrong') : obstacle.type;
      const title = t(kind === 'friend' && this.obstacleTargets.length > 1 ? 'obstacle.friends' : `obstacle.${kind}`);
      const good = (HELP_OPTIONS as readonly string[]).includes(kind);
      this.asUi(() => this.banner.show(title, this.lessons?.first(kind) ? t(`info.${kind}`) : null, ICON[kind], !good, EVENT_INFO_TIME));
      audio.play(obstacle.type === 'rain' ? 'thunder' : obstacle.type === 'sun' ? 'sun' : 'warning');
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
}
