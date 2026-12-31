import {
  BASKET_MAX_ITEMS,
  BASKET_SPAWN_INTERVAL,
  BREAD_TIME,
  CLEAN_BASKET_CELL,
  CLOTHES,
  COVER_CELL,
  DIRTY_BASKET_CELL,
  DRY_CRATE_CELL,
  FIRST_SPAWN_DELAY,
  GARDEN_COLS,
  GARDEN_ROWS,
  GATE_COL,
  HELPER_SPEED,
  PIGEON_CELLS,
  PLAYER_START_CELL,
  START_WET_ITEMS,
  POINTS,
  TOSS_TIME,
  WASH_TIME,
  WIRE_ROW,
  type ClothesType,
} from '../config';
import { Rng } from '../core/rng';
import type { FriendAnimal } from './animals';
import type { DisasterTarget } from './disasters';
import { exposeToClimate, MILD, type Climate } from './climate';
import { NO_EXTRAS, type Extras } from './extras';
import type { Terrain } from './chain/terrain';
import { Foam } from './foam';
import { PigeonGang } from './pigeons';
import { ClothesLine, dropAll, type PlacedLaundry, type ClothesItem, type GroundItem, type LineSlot, type WindState } from './ClothesLine';
import { Friend } from './Friend';
import { Gate } from './Gate';
import { STEPS, type Task, type TaskSource } from './tasks';

export type { ClothesItem, ClothesState, GroundItem, LineSlot, WindState } from './ClothesLine';

export type Dir = 'up' | 'down' | 'left' | 'right';

/** Something the view may want to celebrate (points popup, sound later). */
export interface YardEvent {
  kind: 'take' | 'hang' | 'unhang' | 'deliver' | 'pickUp' | 'returnDirty' | 'putBack' | 'putDown' | 'cover' | 'uncover' | 'openGate' | 'closeGate' | 'scare' | 'hide' | 'pay' | 'goIn' | 'bread';
  points: number;
  item: ClothesItem | null; // null: nothing to do with clothes
  col: number;
  row: number;
}

/** Position in garden cell coordinates (fractions allowed, row < 0 is at the house wall). */
export interface CellPos {
  col: number;
  row: number;
}

type HelperPhase = 'idle' | 'toDirty' | 'toDoorLoaded' | 'washing' | 'toClean' | 'toDoorEmpty';

const CLOTHES_TYPES = Object.keys(CLOTHES) as ClothesType[];
const DOOR: CellPos = { col: GATE_COL, row: -0.35 };

/** Cells taken by the baskets and the crate: the player can't walk onto them, only stand next to them. */
const STATION_CELLS = [DIRTY_BASKET_CELL, CLEAN_BASKET_CELL, DRY_CRATE_CELL];

export function isStationCell(col: number, row: number): boolean {
  return STATION_CELLS.some(([c, r]) => c === col && r === row);
}

/** Spot next to a basket where the helper stands (on the door side of the basket). */
function besideBasket([col, row]: readonly [number, number]): CellPos {
  return { col: col + (col < GATE_COL ? 0.45 : -0.45), row };
}

/**
 * Game state of one player's yard: baskets, helper, drying line, the player and their score.
 * Pure logic driven by `update(dt)`, so pausing the scene pauses everything.
 */
export class YardModel implements TaskSource, DisasterTarget {
  readonly dirtyBasket: ClothesItem[] = [];
  readonly cleanBasket: ClothesItem[] = [];
  /** New dirty clothes flying out of the house window into the dirty basket; `left`: s until they land. */
  readonly incoming: { item: ClothesItem; left: number }[] = [];
  /** The drying line with the clothes on the lawn and the weather (see ClothesLine). */
  readonly line: ClothesLine;
  readonly player: CellPos;
  readonly gate = new Gate({ col: GATE_COL, row: GARDEN_ROWS - 1 });
  carrying: ClothesItem | null = null;
  /** Only with the pigeon mafia DLC. */
  readonly pigeons: PigeonGang | null;
  /** Only with the foam party DLC. */
  readonly foam: Foam | null;
  /** What a chain reaction does to the lawn (null: nothing going on). */
  terrain: Terrain | null = null;
  /** Locusts are about: the door is open to hide behind it. */
  locusts = false;
  /** The player hides in the house. */
  indoors = false;
  /** s until the player comes out of the house with bread for the pigeons (0: not looking for it). */
  private breadLeft = 0;
  score = 0;
  /** The UFO has shot the house away: nothing new comes and nothing gets washed. */
  houseGone = false;
  /** Points for handing clothes in are multiplied by this (more under a rainbow). */
  deliverMultiplier = 1;
  /** A friend visiting and helping (null when nobody is there). */
  friend: Friend | null = null;
  /** Things that happened without the player's action (the friend's work, scared kids) since the last `takeEvents()` (for popups and sounds). */
  private events: YardEvent[] = [];

  // helper
  helperPos: CellPos = { ...DOOR };
  helperPhase: HelperPhase = 'idle';
  helperItem: ClothesItem | null = null;
  washLeft = 0;
  readonly washTotal: number;

  private spawnLeft: number;
  private nextId = 1;
  private helperFrom: CellPos = { ...DOOR };
  private helperTo: CellPos = { ...DOOR };
  private helperT = 0;
  private helperDuration = 0;

  /** `rng`: clothes sequence; `obstacleRng`: which clothes the obstacles hit. */
  constructor(
    private readonly rng: Rng,
    obstacleRng: Rng,
    private readonly tempo: number,
    slotCells: { col: number; row: number }[],
    /** Whether rain leaves puddles that passing cars splash through. */
    puddles = true,
    /** Drying speed of the season. */
    dryRate = 1,
    private readonly climate: Climate = MILD,
    extras: Extras = NO_EXTRAS,
  ) {
    this.line = new ClothesLine(obstacleRng, tempo, slotCells, { row: Math.min(GARDEN_ROWS - 1, WIRE_ROW + 1), minCol: 0, maxCol: GARDEN_COLS - 1 }, puddles, dryRate);
    this.player = { col: PLAYER_START_CELL[0], row: PLAYER_START_CELL[1] };
    for (let i = 0; i < START_WET_ITEMS; i++) this.cleanBasket.push(this.newItem('wet'));
    this.spawnLeft = FIRST_SPAWN_DELAY / tempo;
    this.washTotal = WASH_TIME / tempo;
    this.pigeons = extras.pigeons ? new PigeonGang(new Rng(extras.seed), () => this.pigeonPrey(), PIGEON_CELLS) : null;
    this.foam = extras.foam ? new Foam(new Rng(extras.seed + 1), { col: GATE_COL, row: 0 }, (from, dir) => this.canStep(from, dir)) : null;
    this.expose();
  }

  // the line's state, for the views and the obstacles
  get slots(): LineSlot[] {
    return this.line.slots;
  }
  get ground(): GroundItem[] {
    return this.line.ground;
  }
  get raining(): boolean {
    return this.line.raining;
  }
  get sunny(): boolean {
    return this.line.sunny;
  }
  get wind(): WindState {
    return this.line.wind;
  }
  get hasPuddle(): boolean {
    return this.line.hasPuddle;
  }

  get helperVisible(): boolean {
    return this.helperPhase !== 'washing' && this.helperPhase !== 'idle';
  }

  update(dt: number): void {
    if (!this.houseGone) this.updateSpawn(dt);
    for (let i = this.incoming.length - 1; i >= 0; i--) {
      this.incoming[i].left -= dt;
      if (this.incoming[i].left <= 0) this.dirtyBasket.push(this.incoming.splice(i, 1)[0].item);
    }
    if (!this.houseGone) this.updateHelper(dt);
    if (this.friend) {
      this.events.push(...this.friend.update(dt));
      if (this.friend.phase === 'gone') this.friend = null;
    }
    this.line.update(dt);
    this.gate.update([this.player]);
    this.pigeons?.update(dt);
    this.updateBread(dt);
    this.foam?.update(dt);
    if (this.foam?.active) this.line.rinse((cell) => this.foam!.covers(cell));
    this.expose();
  }

  private updateBread(dt: number): void {
    if (this.breadLeft === 0) return;
    this.breadLeft = Math.max(0, this.breadLeft - dt);
    if (this.breadLeft > 0) return;
    this.indoors = false;
    if (!this.pigeons!.wantsBread) return; // too late
    this.pigeons!.breadWith = 0;
    this.events.push({ kind: 'bread', points: 0, item: null, ...this.player });
  }

  /** Into the house for bread. */
  private goIn(): void {
    this.indoors = true;
    this.breadLeft = BREAD_TIME;
  }

  /** Clean laundry on the line and in the clean basket. */
  private pigeonPrey(): ClothesItem[] {
    return [...this.slots.flatMap((s) => s.item ?? []), ...this.cleanBasket].filter((i) => i.state !== 'dirty');
  }

  /** The whole yard is outdoors; the helper brings the washed clothes out of the house. */
  private expose(): void {
    exposeToClimate(this.climate, this.laundry().map((l) => l.item));
    if (this.helperPhase === 'toClean') exposeToClimate(this.climate, [this.helperItem!]);
  }

  /** The player outside the gate has scared the kids with the ball away. */
  scareKids(): void {
    this.gate.kids = false;
    this.events.push({ kind: 'scare', points: 0, item: null, ...this.player });
  }

  move(dir: Dir): boolean {
    if (this.indoors) {
      if (dir !== 'down' || this.breadLeft > 0) return false;
      this.indoors = false;
      return true;
    }
    if (this.locusts && dir === 'up' && this.atDoor) {
      this.hide();
      return true;
    }
    if (this.pigeons?.wantsBread && dir === 'up' && this.atDoor) {
      this.goIn();
      this.events.push({ kind: 'goIn', points: 0, item: null, ...this.player });
      return true;
    }
    if (!this.canStep(this.player, dir)) return false;
    const step = () => {
      this.foam?.tread(this.player);
      this.player.col += STEPS[dir][0];
      this.player.row += STEPS[dir][1];
    };
    step();
    const slides = this.foam?.covers(this.player) || this.terrain?.slippery(this.player);
    if (slides && this.canStep(this.player, dir)) step(); // whee!
    return true;
  }

  private get atDoor(): boolean {
    return !this.houseGone && this.player.col === GATE_COL && this.player.row === 0;
  }

  private hide(): void {
    this.indoors = true;
    this.events.push({ kind: 'hide', points: 0, item: null, ...this.player });
  }

  // ---- what to do next (see tasks.ts) ----

  position(): CellPos {
    return this.player;
  }

  canStep(from: CellPos, dir: Dir): boolean {
    const col = from.col + STEPS[dir][0];
    const row = from.row + STEPS[dir][1];
    const throughGate = this.gate.allows(from, { col, row });
    if (throughGate !== null) return throughGate;
    if (this.terrain?.blocked({ col, row })) return false;
    return col >= 0 && col < GARDEN_COLS && row >= 0 && row < GARDEN_ROWS && !isStationCell(col, row);
  }

  wallBetween(): boolean {
    return false;
  }

  isStation({ col, row }: CellPos): boolean {
    return isStationCell(col, row);
  }

  tasks(): Task[] {
    if (this.indoors) return [];
    if (this.locusts && !this.houseGone) return [{ kind: 'hide', col: GATE_COL, row: 0 }];
    const { needsCover, needsUncover } = this.line;
    const crank: Task[] = needsCover || needsUncover ? [{ kind: needsCover ? 'cover' : 'uncover', col: COVER_CELL[0], row: COVER_CELL[1] }] : [];
    const gate = this.slots.some((s) => s.item) ? this.gate.tasks() : []; // the ball only matters when something hangs
    return [...(this.pigeons?.tasks(0, [GATE_COL, 0]) ?? []), ...crank, ...gate, ...this.laundryTasks()];
  }

  private laundryTasks(): Task[] {
    const at = (kind: Task['kind'], [col, row]: readonly [number, number]): Task => ({ kind, col, row });
    const state = this.carrying?.state;
    if (state === 'dry') return [at('deliver', DRY_CRATE_CELL)];
    if (state === 'dirty') return [at('returnDirty', DIRTY_BASKET_CELL)];
    if (state === 'wet') {
      const free = this.slots.filter((s) => !s.item);
      // with a full line, clothes that can be swapped (dry or dirty)
      const usable = free.length > 0 ? free : this.slots.filter((s) => s.item!.state !== 'wet');
      return usable.map((s) => at(s.item ? 'swap' : 'hang', [s.col, s.row]));
    }
    const out = this.ground.map((g) => at('pickUp', [g.col, g.row]));
    for (const s of this.slots) {
      if (s.item?.state === 'dry') out.push(at('unhang', [s.col, s.row]));
      if (s.item?.state === 'dirty') out.push(at('unhangDirty', [s.col, s.row]));
    }
    // taking more wet clothes helps only when they can be hung somewhere
    if (this.cleanBasket.length > 0 && this.slots.some((s) => s.item?.state !== 'wet')) out.push(at('takeWet', CLEAN_BASKET_CELL));
    return out;
  }

  /** Clothes can be laid down on any free lawn: not under the line, at the crank, at the gate or next to a station, where the action means something else. */
  private canLayDown(col: number, row: number): boolean {
    const byStation = STATION_CELLS.some(([c, r]) => Math.abs(c - col) + Math.abs(r - row) === 1);
    if (this.gate.isInside({ col, row }) || this.gate.isOutside({ col, row })) return false;
    return !byStation && !this.line.slotAt(col, row) && !(col === COVER_CELL[0] && row === COVER_CELL[1]);
  }

  /**
   * The single context action: take / hang / take down / hand in. Where there is nothing to go on with, it undoes:
   * clothes go back where they came from (with the point for taking or hanging them), or down on the lawn.
   */
  action(): YardEvent | null {
    if (this.indoors) return null;
    if (this.locusts && this.atDoor) {
      this.indoors = true;
      return { kind: 'hide', points: 0, item: null, ...this.player };
    }
    const { col, row } = this.player;
    // stations are used from a cell next to them (sharing a side)
    const at = (cell: readonly [number, number]) => Math.abs(cell[0] - col) + Math.abs(cell[1] - row) === 1;
    const event = (kind: YardEvent['kind'], item: ClothesItem | null, points: number): YardEvent => {
      this.score = Math.max(0, this.score + points); // undoing can cost a point that is already gone (locusts)
      return { kind, item, points, col, row };
    };

    // bread, paying, the crank and the gate work with full paws too
    if (this.pigeons?.wantsBread && this.atDoor) {
      this.goIn();
      return event('goIn', null, 0);
    }
    if (this.pigeons?.pay(0, this.player)) return event('pay', null, 0);
    if (col === COVER_CELL[0] && row === COVER_CELL[1]) return event(this.line.turnCrank(), null, 0);
    if (this.gate.isInside(this.player)) {
      const kind = this.gate.turn([this.player]);
      return kind && event(kind, null, 0);
    }

    if (!this.carrying) {
      const g = this.line.groundAt(col, row); // topmost item of the pile in this cell
      if (g >= 0) {
        this.carrying = this.ground.splice(g, 1)[0].item;
        return event('pickUp', this.carrying, 0);
      }
    }

    const slot = this.line.slotAt(col, row);
    if (slot) {
      // hanging wet clothes; a dry or dirty item already there is swapped into the paws,
      // so a player carrying wet clothes never gets stuck with a full line
      const swappable = slot.item?.state === 'dry' || slot.item?.state === 'dirty';
      if (this.carrying?.state === 'wet' && (!slot.item || swappable)) {
        const item = this.carrying;
        this.carrying = slot.item;
        this.hangOn(slot, item);
        return event('hang', item, POINTS.hangOnLine);
      }
      // dry clothes go to the crate, dirty ones (splashed) back to the dirty basket
      if (!this.carrying && swappable) {
        this.carrying = this.line.takeOff(slot);
        return event('unhang', this.carrying, POINTS.collectDry);
      }
      if (this.carrying?.state === 'dry' && !slot.item) {
        const item = this.carrying;
        this.carrying = null;
        this.hangOn(slot, item);
        return event('putBack', item, -POINTS.collectDry);
      }
    }

    // next to the clean basket; under the line the line comes first (a cell can be next to both)
    if (!this.carrying && at(CLEAN_BASKET_CELL) && this.cleanBasket.length > 0) {
      this.carrying = this.cleanBasket.shift()!;
      return event('take', this.carrying, POINTS.takeFromBasket);
    }
    if (this.carrying?.state === 'wet' && at(CLEAN_BASKET_CELL)) {
      const item = this.carrying;
      this.carrying = null;
      this.cleanBasket.unshift(item);
      return event('putBack', item, -POINTS.takeFromBasket);
    }
    if (!this.carrying && slot?.item) {
      this.carrying = this.line.takeOff(slot); // still wet: hung by mistake
      return event('unhang', this.carrying, -POINTS.hangOnLine);
    }

    if (this.carrying?.state === 'dirty' && at(DIRTY_BASKET_CELL)) {
      const item = this.carrying;
      this.carrying = null;
      this.dirtyBasket.push(item); // may go over BASKET_MAX_ITEMS; only new spawns respect the limit
      return event('returnDirty', item, 0);
    }

    if (this.carrying?.state === 'dry' && at(DRY_CRATE_CELL)) {
      const item = this.carrying;
      this.carrying = null;
      return event('deliver', item, CLOTHES[item.type].points * this.deliverMultiplier);
    }

    if (this.carrying && this.canLayDown(col, row)) {
      const item = this.carrying;
      this.carrying = null;
      this.line.layDown(item, col, row);
      return event('putDown', item, 0);
    }
    return null;
  }

  /** Puts clothes on a line slot (see ClothesLine). */
  hangOn(slot: LineSlot, item: ClothesItem): void {
    this.line.hangOn(slot, item);
  }

  /** Events (see `events`) since the last call. */
  takeEvents(): YardEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---- helps ----

  /** A friend (`animal`) drops by and does `jobs` jobs; ignored while another one is still here. */
  friendVisit(jobs: number, animal: FriendAnimal): void {
    if (!this.friend) this.friend = new Friend(this, this.tempo, jobs, animal);
  }

  /** The house is gone, with the helper, what is in the wash and what was flying out of the window. */
  destroyHouse(): void {
    this.houseGone = true;
    this.incoming.length = 0;
    this.helperPhase = 'idle';
    this.helperItem = null;
    this.indoors = false;
    this.breadLeft = 0;
    if (this.carrying?.state === 'dirty') this.carrying = null;
    this.pigeons?.stop();
    this.foam?.stop();
  }

  // ---- disasters (see disasters.ts) ----

  laundry(): PlacedLaundry[] {
    const at = (where: PlacedLaundry['where'], items: ClothesItem[], col: number, row: number) => items.map((item) => ({ where, item, col, row }));
    return [
      ...this.line.laundry(),
      ...at('store', this.dirtyBasket, ...DIRTY_BASKET_CELL),
      ...at('store', this.cleanBasket, ...CLEAN_BASKET_CELL),
      ...at('paws', this.carrying ? [this.carrying] : [], this.player.col, this.player.row),
    ];
  }

  removeLaundry(gone: ReadonlySet<ClothesItem>): void {
    this.line.removeLaundry(gone);
    dropAll(this.dirtyBasket, (i) => gone.has(i));
    dropAll(this.cleanBasket, (i) => gone.has(i));
    if (this.carrying && gone.has(this.carrying)) this.carrying = null;
  }

  outdoors(): CellPos[] {
    return this.indoors ? [] : [this.player];
  }

  shove(dir: Dir, who: (pos: CellPos) => boolean = () => true): void {
    if (!this.indoors && who(this.player) && this.canStep(this.player, dir)) this.move(dir);
  }

  setLocusts(on: boolean): void {
    this.locusts = on;
    if (!on && this.breadLeft === 0) this.indoors = false;
  }

  // ---- obstacles and weather (on the line) ----

  splashByCar(): number[] {
    return this.line.splashByCar();
  }
  birdAim(): number {
    return this.line.birdAim();
  }
  birdHit(slot: number): boolean {
    return this.line.birdHit(slot);
  }
  ballHit(): number | null {
    return this.line.ballHit();
  }
  setRain(on: boolean): void {
    this.line.setRain(on);
  }
  setWind(strength: WindState): void {
    this.line.setWind(strength);
  }
  setSun(on: boolean): void {
    this.line.setSun(on);
  }

  /** The next piece of the shared clothes sequence. */
  private newItem(state: ClothesItem['state']): ClothesItem {
    return { id: this.nextId++, type: this.rng.pick(CLOTHES_TYPES), state };
  }

  private updateSpawn(dt: number): void {
    this.spawnLeft -= dt;
    if (this.spawnLeft > 0) return;
    if (this.dirtyBasket.length + this.incoming.length >= BASKET_MAX_ITEMS) {
      this.spawnLeft = 0; // wait for room, keeping the shared sequence order
      return;
    }
    this.incoming.push({ item: this.newItem('dirty'), left: TOSS_TIME });
    this.spawnLeft += BASKET_SPAWN_INTERVAL / this.tempo;
  }

  private walk(to: CellPos, phase: HelperPhase): void {
    this.helperFrom = { ...this.helperPos };
    this.helperTo = to;
    this.helperT = 0;
    const dist = Math.hypot(to.col - this.helperFrom.col, to.row - this.helperFrom.row);
    this.helperDuration = Math.max(0.05, dist / (HELPER_SPEED * this.tempo));
    this.helperPhase = phase;
  }

  private updateHelper(dt: number): void {
    switch (this.helperPhase) {
      case 'idle':
        if (this.dirtyBasket.length > 0) this.walk(besideBasket(DIRTY_BASKET_CELL), 'toDirty');
        return;
      case 'washing':
        this.washLeft -= dt;
        if (this.washLeft <= 0) {
          this.helperItem!.state = 'wet';
          delete this.helperItem!.sooty;
          delete this.helperItem!.iced;
          this.walk(besideBasket(CLEAN_BASKET_CELL), 'toClean');
        }
        return;
      default:
        break;
    }
    // walking phases
    this.helperT = Math.min(1, this.helperT + dt / this.helperDuration);
    this.helperPos = {
      col: this.helperFrom.col + (this.helperTo.col - this.helperFrom.col) * this.helperT,
      row: this.helperFrom.row + (this.helperTo.row - this.helperFrom.row) * this.helperT,
    };
    if (this.helperT < 1) return;
    switch (this.helperPhase) {
      case 'toDirty':
        this.helperItem = this.dirtyBasket.shift() ?? null;
        this.walk({ ...DOOR }, this.helperItem ? 'toDoorLoaded' : 'toDoorEmpty');
        break;
      case 'toDoorLoaded':
        this.helperPhase = 'washing';
        this.washLeft = this.washTotal;
        break;
      case 'toClean':
        this.cleanBasket.push(this.helperItem!);
        this.helperItem = null;
        this.walk({ ...DOOR }, 'toDoorEmpty');
        break;
      case 'toDoorEmpty':
        this.helperPhase = 'idle';
        break;
    }
  }
}
