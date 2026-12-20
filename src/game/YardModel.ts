import {
  BASKET_MAX_ITEMS,
  BASKET_SPAWN_INTERVAL,
  CLEAN_BASKET_CELL,
  CLOTHES,
  DIRTY_BASKET_CELL,
  DRY_CRATE_CELL,
  FIRST_SPAWN_DELAY,
  GARDEN_COLS,
  GARDEN_ROWS,
  GATE_COL,
  HELPER_SPEED,
  CAR_SPLASH_CHANCE,
  POINTS,
  PUDDLE_TIME,
  SUN_DRY_TIME,
  TOSS_TIME,
  WASH_TIME,
  WIND_LIGHT_DRY_SPEEDUP,
  WIND_STRONG_DROP_CHANCE,
  WIRE_ROW,
  type ClothesType,
} from '../config';
import type { Rng } from '../core/rng';
import type { FriendAnimal } from './animals';
import { Friend } from './Friend';

export type ClothesState = 'dirty' | 'wet' | 'dry';

export interface ClothesItem {
  id: number;
  type: ClothesType;
  state: ClothesState;
}

export interface LineSlot {
  col: number;
  row: number;
  item: ClothesItem | null;
  /** Seconds of drying left (already divided by tempo). */
  dryLeft: number;
  dryTotal: number;
}

export type Dir = 'up' | 'down' | 'left' | 'right';

/** Clothes lying on the lawn (blown or knocked off the line); pick them up with the action. */
export interface GroundItem {
  item: ClothesItem;
  col: number;
  row: number;
  /** Slot it fell from (for the falling animation). */
  fromSlot: number;
}

export type WindState = 'none' | 'light' | 'strong';

/** Something the view may want to celebrate (points popup, sound later). */
export interface YardEvent {
  kind: 'take' | 'hang' | 'unhang' | 'deliver' | 'pickUp' | 'returnDirty';
  points: number;
  item: ClothesItem;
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
export class YardModel {
  readonly dirtyBasket: ClothesItem[] = [];
  readonly cleanBasket: ClothesItem[] = [];
  /** New dirty clothes flying out of the house window into the dirty basket; `left`: s until they land. */
  readonly incoming: { item: ClothesItem; left: number }[] = [];
  readonly slots: LineSlot[];
  readonly ground: GroundItem[] = [];
  readonly player: CellPos;
  raining = false;
  /** The sun is out: wet clothes on the line dry within SUN_DRY_TIME. */
  sunny = false;
  /** Seconds the rain puddles in front of the yard still last after the rain. */
  puddleLeft = 0;
  wind: WindState = 'none';
  carrying: ClothesItem | null = null;
  score = 0;
  /** A friend visiting and helping (null when nobody is there). */
  friend: Friend | null = null;
  /** Things the friend did since the last `takeEvents()` (for popups and sounds). */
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
    private readonly obstacleRng: Rng,
    private readonly tempo: number,
    slotCells: { col: number; row: number }[],
    /** Whether rain leaves puddles that passing cars splash through. */
    private readonly puddles = true,
  ) {
    this.slots = slotCells.map(({ col, row }) => ({ col, row, item: null, dryLeft: 0, dryTotal: 1 }));
    this.player = { col: GATE_COL, row: GARDEN_ROWS - 1 }; // starts at the gate
    this.spawnLeft = FIRST_SPAWN_DELAY / tempo;
    this.washTotal = WASH_TIME / tempo;
  }

  /** Puddles lie on the road during the rain and for a while after it; passing cars splash through them. */
  get hasPuddle(): boolean {
    return (this.raining && this.puddles) || this.puddleLeft > 0;
  }

  get helperVisible(): boolean {
    return this.helperPhase !== 'washing' && this.helperPhase !== 'idle';
  }

  update(dt: number): void {
    if (this.puddleLeft > 0) this.puddleLeft = Math.max(0, this.puddleLeft - dt);
    this.updateSpawn(dt);
    for (let i = this.incoming.length - 1; i >= 0; i--) {
      this.incoming[i].left -= dt;
      if (this.incoming[i].left <= 0) this.dirtyBasket.push(this.incoming.splice(i, 1)[0].item);
    }
    this.updateHelper(dt);
    if (this.friend) {
      this.events.push(...this.friend.update(dt));
      if (this.friend.phase === 'gone') this.friend = null;
    }
    const dryRate = this.raining ? 0 : this.wind === 'light' ? WIND_LIGHT_DRY_SPEEDUP : 1;
    this.slots.forEach((s, i) => {
      if (!s.item) return;
      if (this.wind === 'strong' && this.obstacleRng.next() < 1 - Math.pow(1 - WIND_STRONG_DROP_CHANCE, dt)) {
        this.dropFromSlot(i, 1); // blown to the right, with the wind
        return;
      }
      if (s.item.state === 'wet') {
        s.dryLeft -= this.sunny ? (dt * s.dryTotal) / SUN_DRY_TIME : dt * dryRate;
        if (s.dryLeft <= 0) {
          s.dryLeft = 0;
          s.item.state = 'dry';
        }
      }
    });
  }

  move(dir: Dir): boolean {
    const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    const col = this.player.col + dc;
    const row = this.player.row + dr;
    if (col < 0 || col >= GARDEN_COLS || row < 0 || row >= GARDEN_ROWS) return false;
    if (isStationCell(col, row)) return false;
    this.player.col = col;
    this.player.row = row;
    return true;
  }

  /** The single context action: take / hang / take down / hand in. */
  action(): YardEvent | null {
    const { col, row } = this.player;
    // stations are used from a cell next to them (sharing a side)
    const at = (cell: readonly [number, number]) => Math.abs(cell[0] - col) + Math.abs(cell[1] - row) === 1;
    const event = (kind: YardEvent['kind'], item: ClothesItem, points: number): YardEvent => {
      this.score += points;
      return { kind, item, points, col, row };
    };

    if (!this.carrying) {
      let g = this.ground.length - 1; // topmost item of the pile in this cell
      while (g >= 0 && (this.ground[g].col !== col || this.ground[g].row !== row)) g--;
      if (g >= 0) {
        this.carrying = this.ground.splice(g, 1)[0].item;
        return event('pickUp', this.carrying, 0);
      }
    }

    const slot = this.slots.find((s) => s.col === col && s.row === row);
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
      if (!this.carrying && (slot.item?.state === 'dry' || slot.item?.state === 'dirty')) {
        const item = slot.item;
        slot.item = null;
        this.carrying = item;
        return event('unhang', item, POINTS.collectDry);
      }
    }

    // next to the clean basket; under the line the line comes first (a cell can be next to both)
    if (!this.carrying && at(CLEAN_BASKET_CELL) && this.cleanBasket.length > 0) {
      this.carrying = this.cleanBasket.shift()!;
      return event('take', this.carrying, POINTS.takeFromBasket);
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
      return event('deliver', item, CLOTHES[item.type].points);
    }
    return null;
  }

  /** Puts wet clothes on a line slot; drying starts from the beginning. */
  hangOn(slot: LineSlot, item: ClothesItem): void {
    slot.item = item;
    slot.dryTotal = CLOTHES[item.type].dryTime / this.tempo;
    slot.dryLeft = slot.dryTotal;
  }

  /** Events of the friend's work since the last call. */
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

  // ---- obstacles ----

  private occupiedSlots(filter: (item: ClothesItem) => boolean = () => true): number[] {
    return this.slots.flatMap((s, i) => (s.item && filter(s.item) ? [i] : []));
  }

  private pickSlot(filter?: (item: ClothesItem) => boolean): number | null {
    const options = this.occupiedSlots(filter);
    return options.length ? this.obstacleRng.pick(options) : null;
  }

  /** A car drives by in the lane next to the sidewalk: harmless unless there's a puddle. */
  splashByCar(): number[] {
    if (!this.hasPuddle) return [];
    const hit = this.occupiedSlots((item) => item.state !== 'dirty').filter(() => this.obstacleRng.next() < CAR_SPLASH_CHANCE);
    for (const i of hit) this.slots[i].item!.state = 'dirty';
    return hit;
  }

  /** Bird: picks one random spot (line slot) of the yard to drop on, whatever hangs there (or nothing). */
  birdAim(): number {
    return Math.floor(this.obstacleRng.next() * this.slots.length);
  }

  /** The bird's dropping lands on a slot: the item there gets dirty (unless it was taken down meanwhile). */
  birdHit(slot: number): boolean {
    const item = this.slots[slot].item;
    if (!item || item.state === 'dirty') return false;
    item.state = 'dirty';
    return true;
  }

  /** Ball: knocks one hung item onto the lawn. */
  ballHit(): number | null {
    const i = this.pickSlot();
    if (i !== null) this.dropFromSlot(i, 0);
    return i;
  }

  /** Rain soaks everything again (drying restarts) and stops drying while it lasts. */
  setRain(on: boolean): void {
    this.raining = on;
    if (!on) {
      this.puddleLeft = this.puddles ? PUDDLE_TIME : 0;
      return;
    }
    for (const s of this.slots) {
      if (s.item && s.item.state !== 'dirty') {
        s.item.state = 'wet';
        s.dryLeft = s.dryTotal;
      }
    }
    for (const g of this.ground) if (g.item.state === 'dry') g.item.state = 'wet';
  }

  /** Sun: everything wet on the line (also what gets hung meanwhile) dries almost at once. */
  setSun(on: boolean): void {
    this.sunny = on;
  }

  setWind(strength: WindState): void {
    this.wind = strength;
  }

  /** Item falls onto the lawn in front of its slot (`dx`: extra columns to the side). Clean clothes are wet again. */
  private dropFromSlot(i: number, dx: number): void {
    const s = this.slots[i];
    const item = s.item!;
    s.item = null;
    if (item.state === 'dry') item.state = 'wet';
    const col = Math.max(0, Math.min(GARDEN_COLS - 1, s.col + dx));
    this.ground.push({ item, col, row: Math.min(GARDEN_ROWS - 1, WIRE_ROW + 1), fromSlot: i });
  }

  private updateSpawn(dt: number): void {
    this.spawnLeft -= dt;
    if (this.spawnLeft > 0) return;
    if (this.dirtyBasket.length + this.incoming.length >= BASKET_MAX_ITEMS) {
      this.spawnLeft = 0; // wait for room, keeping the shared sequence order
      return;
    }
    this.incoming.push({ item: { id: this.nextId++, type: this.rng.pick(CLOTHES_TYPES), state: 'dirty' }, left: TOSS_TIME });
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
