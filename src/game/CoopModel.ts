import {
  CLOTHES,
  COOP_ALL_FROZEN_TIME,
  COOP_BREAD_CELL,
  COOP_CHUTE_CELL,
  COOP_COLS,
  COOP_COVER_CELL,
  COOP_DIRTY_MAX,
  COOP_FREEZE_TIME,
  COOP_GARDEN_COL,
  COOP_GARDEN_DOOR_ROW,
  COOP_GATE_COL,
  COOP_KIDS_COUNT,
  COOP_KIDS_INTERVAL,
  COOP_KIDS_ITEMS,
  COOP_KIDS_TIME,
  COOP_LAUNDRY_COL,
  COOP_LINE_COLS,
  COOP_PIGEON_CELLS,
  COOP_POINTS_MULTIPLIER,
  COOP_RACK_CELL,
  COOP_READY_BASKET_CELL,
  COOP_ROOM_DOOR_ROW,
  COOP_ROWS,
  COOP_STAIRS_BOTTOM_ROW,
  COOP_STAIRS_COL,
  COOP_START,
  COOP_START_PILES,
  COOP_TEAMS,
  COOP_THAW_TIME,
  COOP_WASH_TIME,
  COOP_WASHER_CELL,
  COOP_WASHER_START_DELAY,
  COOP_WINTER_START,
  COOP_WIRE_ROWS,
  type ClothesType,
  type CoopTeam,
} from '../config';
import { Rng } from '../core/rng';
import { exposeToClimate, MILD, type Climate } from './climate';
import { NO_EXTRAS, type Extras } from './extras';
import type { Terrain } from './chain/terrain';
import { Foam } from './foam';
import { PigeonGang } from './pigeons';
import { ClothesLine, dropAll, type ClothesItem, type PlacedLaundry } from './ClothesLine';
import type { DisasterTarget } from './disasters';
import { Gate } from './Gate';
import { STEPS, type Task, type TaskSource } from './tasks';
import type { CellPos, Dir } from './YardModel';

type Cell = readonly [number, number];

export type WasherState = 'open' | 'washing' | 'done';

export interface CoopPlayer {
  pos: CellPos;
  /** Empty paws, one dirty thing, or a basket of clean ones (wet and dry together); a whole basket can also get dirty outdoors. */
  carrying: ClothesItem[];
  // ---- only in the winter DLC ----
  /** Wears a jacket from the coat rack. */
  jacket: boolean;
  /** Is, or was a moment ago, outdoors. */
  out: boolean;
  /** s spent outdoors without a jacket. */
  cold: number;
  /** Turned into ice: can't do anything until warmed up in the house. */
  frozen: boolean;
  /** s in the house until a frozen raccoon can move again. */
  thawLeft: number;
  /** The friend who pulls this frozen raccoon home. */
  pulledBy: number | null;
}

/** Dirty clothes lying on the floor. */
export interface Pile {
  col: number;
  row: number;
  items: ClothesItem[];
}

/** Something to show and play: which player, what happened, where, and the points. */
export interface CoopEvent {
  player: number;
  kind: 'take' | 'pickUp' | 'putDown' | 'hang' | 'unhang' | 'load' | 'unload' | 'deliver' | 'putBack' | 'cover' | 'uncover' | 'openGate' | 'closeGate' | 'scare' | 'jacket' | 'freeze' | 'grab' | 'thaw' | 'pay' | 'bread';
  item: ClothesItem | null;
  points: number;
  col: number;
  row: number;
}

const CLOTHES_TYPES = Object.keys(CLOTHES) as ClothesType[];
const STATIONS: Cell[] = [COOP_READY_BASKET_CELL, COOP_WASHER_CELL];
/** Where the ready basket stands once there is no house: the front right corner of the garden. */
const GARDEN_BASKET_CELL: Cell = [COOP_COLS - 1, COOP_ROWS - 1];
const JACKET_TASK: Task = { kind: 'jacket', col: COOP_RACK_CELL[0], row: COOP_RACK_CELL[1] };

export function isCoopStation(col: number, row: number): boolean {
  return STATIONS.some(([c, r]) => c === col && r === row);
}

/** The cells of the stairs: nobody walks there. */
export function isCoopStairs(col: number, row: number): boolean {
  return col === COOP_STAIRS_COL && row <= COOP_STAIRS_BOTTOM_ROW;
}

/** Whether a wall stands between two neighbouring cells (walls run between the room, the laundry room and the garden). */
export function coopWallBetween(a: CellPos, b: CellPos): boolean {
  if (a.row !== b.row) return false;
  const right = Math.max(a.col, b.col);
  if (right === COOP_LAUNDRY_COL) return a.row !== COOP_ROOM_DOOR_ROW;
  if (right === COOP_GARDEN_COL) return a.row !== COOP_GARDEN_DOOR_ROW;
  return false;
}

/**
 * Game state of the co-op mode, made to be as simple as possible: two to four raccoons, one laundry, four steps.
 * Dirty clothes (piles in the room) go into the washer, which starts by itself when full. One press takes the whole
 * wash out in a basket, the basket goes to the line, and the dry things go from the line into the ready basket.
 * The clean basket takes wet and dry clothes together, so there is always something to do and nothing can go wrong.
 * Pure logic driven by `update(dt)`.
 */
export class CoopModel implements TaskSource, DisasterTarget {
  readonly players: CoopPlayer[];
  readonly piles: Pile[] = [];
  /** The drying line in the garden (a bigger team has two, under one cover), with the weather (same as in versus). */
  readonly line: ClothesLine;
  readonly gate = new Gate({ col: COOP_GATE_COL, row: COOP_ROWS - 1 });
  score = 0;
  /** Only with the pigeon mafia DLC. */
  readonly pigeons: PigeonGang | null;
  /** Only with the foam party DLC. */
  readonly foam: Foam | null;
  /** What a chain reaction does to the lawn (null: nothing going on). */
  terrain: Terrain | null = null;
  /** Locusts are about: the raccoons in the garden should run into the house. */
  private locusts = false;
  /** Points for handing clothes in are multiplied by this (more under a rainbow). */
  deliverMultiplier = 1;

  // washer
  readonly washer: ClothesItem[] = [];
  washerState: WasherState = 'open';
  washLeft = 0;
  readonly washTotal: number;
  /** What the players can't walk onto and use from the next cell. */
  private stations: Cell[];
  /** Where dry clothes are handed in. */
  readyCell: Cell = COOP_READY_BASKET_CELL;
  /** The UFO has shot the house away: no kids, no washing, and the raccoons live in the garden. */
  houseGone = false;
  /** s both raccoons have been frozen outdoors. */
  private allFrozen = 0;
  /** s until the washer starts, once it has all it will get. */
  private startLeft = COOP_WASHER_START_DELAY;

  /** Counts the drops from the chute (the view shakes the chute when it changes). */
  chuteDrops = 0;
  /** The kids coming home: off the bus, up the stairs; at the end their clothes fall out of the chute. */
  arrival: { kids: number; items: number; left: number; total: number } | null = null;
  /** Counts the arrivals (each one is a new bus for the view). */
  arrivals = 0;
  private kidsLeft: number;
  /** What the house is like for this many players. */
  readonly team: CoopTeam;
  private nextId = 1;
  private events: CoopEvent[] = [];

  /** `rng`: clothes and kids; `obstacleRng`: which clothes the obstacles hit. */
  constructor(
    private readonly rng: Rng,
    obstacleRng: Rng,
    private readonly tempo: number,
    puddles = true,
    /** Drying speed of the season. */
    dryRate = 1,
    players = 2,
    private readonly climate: Climate = MILD,
    extras: Extras = NO_EXTRAS,
  ) {
    this.team = COOP_TEAMS[players];
    this.stations = [...STATIONS, ...(climate.winter ? [COOP_RACK_CELL] : []), ...(extras.pigeons ? [COOP_BREAD_CELL] : [])];
    this.players = (climate.winter ? COOP_WINTER_START : COOP_START).slice(0, players).map(([col, row]) => ({
      pos: { col, row },
      carrying: [],
      jacket: false,
      out: false,
      cold: 0,
      frozen: false,
      thawLeft: 0,
      pulledBy: null,
    }));
    this.line = new ClothesLine(
      obstacleRng,
      tempo,
      COOP_WIRE_ROWS.slice(0, this.team.lines).flatMap((row) => COOP_LINE_COLS.map((col) => ({ col, row }))),
      { row: COOP_WIRE_ROWS[0] + 1, minCol: COOP_GARDEN_COL, maxCol: COOP_COLS - 1 },
      puddles,
      dryRate * this.team.speed,
    );
    for (const [col, row, count] of COOP_START_PILES) {
      for (let i = 0; i < count; i++) this.addDirty(col, row);
    }
    this.washTotal = COOP_WASH_TIME / tempo / this.team.speed;
    this.kidsLeft = COOP_KIDS_INTERVAL / tempo / this.team.laundry;
    this.pigeons = extras.pigeons ? new PigeonGang(new Rng(extras.seed), () => this.pigeonPrey(), COOP_PIGEON_CELLS) : null;
    const washerFront = { col: COOP_WASHER_CELL[0], row: COOP_WASHER_CELL[1] + 1 };
    this.foam = extras.foam ? new Foam(new Rng(extras.seed + 1), washerFront, (from, dir) => this.canStep(from, dir)) : null;
  }

  /** Dirty clothes lying on the floor. */
  get dirtyCount(): number {
    return this.piles.reduce((n, p) => n + p.items.length, 0);
  }

  update(dt: number): void {
    this.line.update(dt);
    if (!this.houseGone) this.updateKids(dt);
    if (!this.houseGone) this.updateWasher(dt);
    this.gate.update(this.positions);
    this.pigeons?.update(dt);
    this.foam?.update(dt);
    if (this.foam?.active) this.line.rinse((cell) => this.foam!.covers(cell));
    if (this.climate.winter && !this.houseGone) this.updateCold(dt);
    // the weather only gets at what is out of the house
    exposeToClimate(this.climate, this.laundry().filter((l) => this.line.inGarden(l.col)).map((l) => l.item));
  }

  /** Clean laundry on the line and in the baskets the raccoons carry in the garden. */
  private pigeonPrey(): ClothesItem[] {
    const outdoors = this.outdoors();
    const baskets = this.players.flatMap((p) => (outdoors.includes(p.pos) ? p.carrying : []));
    return [...this.line.slots.flatMap((s) => s.item ?? []), ...baskets].filter((i) => i.state !== 'dirty');
  }

  private get positions(): CellPos[] {
    return this.players.map((p) => p.pos);
  }

  /** A raccoon outside the gate has scared the kids with the ball away. */
  scareKids(): void {
    this.gate.kids = false;
    const player = this.positions.findIndex((p) => this.gate.isOutside(p));
    if (player >= 0) this.events.push({ player, kind: 'scare', item: null, points: 0, ...this.gate.outside });
  }

  /**
   * The house is gone with everything in it. Whoever was inside is thrown out into the garden (in winter with their
   * jackets on: there is nowhere to warm up any more), and the ready basket lands in the corner of the garden.
   */
  destroyHouse(): void {
    if (this.houseGone) return;
    this.houseGone = true;
    this.arrival = null;
    this.washer.length = 0;
    this.washerState = 'open';
    const indoors = (col: number) => col < COOP_GARDEN_COL;
    this.removeLaundry(new Set(this.laundry().filter((l) => l.where !== 'paws' && indoors(l.col)).map((l) => l.item)));
    this.readyCell = GARDEN_BASKET_CELL;
    this.stations = [GARDEN_BASKET_CELL];
    this.players.forEach((p, i) => {
      if (p.carrying[0]?.state === 'dirty' && indoors(p.pos.col)) p.carrying.length = 0;
      if (indoors(p.pos.col)) Object.assign(p.pos, { col: COOP_GARDEN_COL, row: i });
      else if (p.pos.col === this.readyCell[0] && p.pos.row === this.readyCell[1]) p.pos.row--;
      Object.assign(p, { jacket: this.climate.winter, frozen: false, pulledBy: null, cold: 0 });
    });
    this.pigeons?.stop();
    this.foam?.stop();
  }

  // ---- disasters (see disasters.ts); only the washer keeps what is in it ----

  laundry(): PlacedLaundry[] {
    return [
      ...this.line.laundry(),
      ...this.piles.flatMap(({ items, col, row }) => items.map((item) => ({ where: 'store' as const, item, col, row }))),
      ...this.players.flatMap(({ carrying, pos }) => carrying.map((item) => ({ where: 'paws' as const, item, ...pos }))),
    ];
  }

  removeLaundry(gone: ReadonlySet<ClothesItem>): void {
    this.line.removeLaundry(gone);
    for (const { items } of this.piles) dropAll(items, (i) => gone.has(i));
    dropAll(this.piles, (p) => p.items.length === 0);
    for (const { carrying } of this.players) dropAll(carrying, (i) => gone.has(i));
    // nothing left to do: the kids come home at once with more
    if (this.washer.length === 0 && this.laundry().length === 0) this.kidsLeft = 0;
  }

  outdoors(): CellPos[] {
    return this.positions.filter((p) => p.col >= COOP_GARDEN_COL);
  }

  shove(dir: Dir, who: (pos: CellPos) => boolean = () => true): void {
    this.players.forEach(({ pos }, i) => pos.col >= COOP_GARDEN_COL && who(pos) && this.move(i, dir));
  }

  setLocusts(on: boolean): void {
    this.locusts = on;
  }

  /** Events since the last call (for popups and sounds). */
  takeEvents(): CoopEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  move(player: number, dir: Dir): boolean {
    const { pos: p, frozen } = this.players[player];
    if (frozen || !this.canStep(p, dir)) return false;
    const pulled = this.players.find((q) => q.pulledBy === player);
    const step = () => {
      this.foam?.tread(p);
      if (pulled) Object.assign(pulled.pos, p); // slides along behind
      p.col += STEPS[dir][0];
      p.row += STEPS[dir][1];
    };
    step();
    const slides = this.foam?.covers(p) || this.terrain?.slippery(p);
    if (slides && this.canStep(p, dir)) step(); // whee!
    return true;
  }

  // ---- winter DLC: jackets and frozen raccoons ----

  private updateCold(dt: number): void {
    const outdoors = this.outdoors();
    this.players.forEach((p, player) => {
      const event = (kind: CoopEvent['kind']) => this.events.push({ player, kind, item: null, points: 0, ...p.pos });
      if (outdoors.includes(p.pos)) {
        p.out = true;
        if (p.jacket || p.frozen) return;
        p.cold += dt;
        if (p.cold < COOP_FREEZE_TIME) return;
        p.frozen = true;
        p.thawLeft = COOP_THAW_TIME;
        for (const q of this.players) if (q.pulledBy === player) q.pulledBy = null;
        event('freeze');
        return;
      }
      if (p.out) p.jacket = false; // back on the rack
      p.out = false;
      p.cold = 0;
      p.pulledBy = null;
      if (!p.frozen) return;
      p.thawLeft -= dt;
      if (p.thawLeft > 0) return;
      p.frozen = false;
      event('thaw');
    });
    // nobody is left to help: both wake up in the house
    this.allFrozen = this.players.every((p) => p.frozen && outdoors.includes(p.pos)) ? this.allFrozen + dt : 0;
    if (this.allFrozen < COOP_ALL_FROZEN_TIME) return;
    this.players.forEach(({ pos }, i) => Object.assign(pos, { col: COOP_WINTER_START[i][0], row: COOP_WINTER_START[i][1] }));
  }

  /** The other raccoon, frozen outdoors, with nobody pulling it yet. */
  private frozenFriend(player: number): CoopPlayer | undefined {
    return this.players.find((p, i) => i !== player && p.frozen && p.pulledBy === null && this.outdoors().includes(p.pos));
  }

  /** In winter: what matters more than the laundry (null: nothing). */
  private winterTasks(player: number): Task[] | null {
    const p = this.players[player];
    if (p.frozen) return [];
    if (this.players.some((q) => q.pulledBy === player)) return [{ kind: 'bringHome', col: COOP_GARDEN_COL - 2, row: COOP_GARDEN_DOOR_ROW }];
    const friend = this.frozenFriend(player);
    if (friend && p.jacket) return [{ kind: 'rescue', ...friend.pos }];
    if (!p.jacket && (friend || this.outdoors().includes(p.pos))) return [JACKET_TASK];
    return null;
  }

  position(player: number): CellPos {
    return this.players[player].pos;
  }

  canStep(from: CellPos, dir: Dir): boolean {
    const to = { col: from.col + STEPS[dir][0], row: from.row + STEPS[dir][1] };
    const throughGate = this.gate.allows(from, to);
    if (throughGate !== null) return throughGate;
    if (this.houseGone && to.col < COOP_GARDEN_COL) return false;
    if (to.col < 0 || to.col >= COOP_COLS || to.row < 0 || to.row >= COOP_ROWS) return false;
    if (this.terrain?.blocked(to)) return false;
    return !this.stations.some(([c, r]) => c === to.col && r === to.row) && !isCoopStairs(to.col, to.row) && !coopWallBetween(from, to);
  }

  wallBetween(a: CellPos, b: CellPos): boolean {
    return coopWallBetween(a, b);
  }

  isStation({ col, row }: CellPos): boolean {
    // a frozen raccoon is grabbed from the next cell
    return this.stations.some(([c, r]) => c === col && r === row) || this.players.some((p) => p.frozen && p.pos.col === col && p.pos.row === row);
  }

  /** Whether the player stands next to a station (sharing a side, with no wall between). */
  isNext(player: number, [col, row]: Cell): boolean {
    const p = this.players[player].pos;
    return Math.abs(col - p.col) + Math.abs(row - p.row) === 1 && !coopWallBetween(p, { col, row });
  }

  /** Dirty things that still fit into the washer, counting the ones already on the way in somebody's paws. */
  private washerRoom(): number {
    if (this.washerState !== 'open' || this.houseGone) return 0;
    return this.team.washer - this.washer.length - this.players.reduce((n, p) => n + (p.carrying[0]?.state === 'dirty' ? p.carrying.length : 0), 0);
  }

  /** Things can be laid down anywhere but under the line, at the crank, at the gate and next to a station. */
  private canLayDown(player: number): boolean {
    const { col, row } = this.players[player].pos;
    if (this.gate.isInside({ col, row }) || this.gate.isOutside({ col, row })) return false;
    return !this.line.slotAt(col, row) && !this.stations.some((cell) => this.isNext(player, cell)) && !(col === COOP_COVER_CELL[0] && row === COOP_COVER_CELL[1]);
  }

  /** The single context action of a player. Where there is nothing to go on with, it undoes: things go back or down on the floor. */
  action(player: number): CoopEvent | null {
    const pl = this.players[player];
    const { col, row } = pl.pos;
    const held = pl.carrying;
    const event = (kind: CoopEvent['kind'], item: ClothesItem | null, points = 0): CoopEvent => {
      this.score += points;
      const e = { player, kind, item, points, col, row };
      this.events.push(e);
      return e;
    };
    const take = (item: ClothesItem, kind: CoopEvent['kind']) => {
      held.push(item);
      return event(kind, item);
    };
    const slot = this.line.slotAt(col, row);

    if (this.climate.winter) {
      if (pl.frozen) return null;
      const friend = this.frozenFriend(player);
      if (friend && Math.abs(friend.pos.col - col) + Math.abs(friend.pos.row - row) <= 1 && !coopWallBetween(friend.pos, pl.pos)) {
        friend.pulledBy = player;
        return event('grab', null);
      }
      if (!pl.jacket && this.isNext(player, COOP_RACK_CELL)) {
        pl.jacket = true;
        return event('jacket', null);
      }
    }

    // bread, paying, the crank and the gate work with full paws too
    if (this.pigeons?.wantsBread && this.isNext(player, COOP_BREAD_CELL)) {
      this.pigeons.breadWith = player;
      return event('bread', null);
    }
    if (this.pigeons?.pay(player, pl.pos)) return event('pay', null);
    if (col === COOP_COVER_CELL[0] && row === COOP_COVER_CELL[1]) return event(this.line.turnCrank(), null);
    if (this.gate.isInside(pl.pos)) {
      const kind = this.gate.turn(this.positions);
      return kind && event(kind, null);
    }

    if (held[0]?.state === 'dirty') {
      if (!this.houseGone && this.isNext(player, COOP_WASHER_CELL) && this.washerState === 'open' && this.washer.length < this.team.washer) {
        const item = held.pop()!;
        this.washer.push(item);
        this.startLeft = COOP_WASHER_START_DELAY;
        return event('load', item);
      }
      if (!this.canLayDown(player)) return null;
      const item = held.pop()!;
      this.addToPile(col, row, item);
      return event('putDown', item);
    }

    const room = held.length < this.team.basket;
    const g = this.line.groundAt(col, row);
    if (g >= 0 && room && (held.length === 0 || this.line.ground[g].item.state !== 'dirty')) {
      const e = take(this.line.ground.splice(g, 1)[0].item, 'pickUp');
      // a whole basket laid down is picked up again at once
      while (e.item!.state !== 'dirty' && held.length < this.team.basket) {
        const i = this.line.groundAt(col, row);
        if (i < 0 || this.line.ground[i].item.state === 'dirty') break;
        held.push(this.line.ground.splice(i, 1)[0].item);
      }
      return e;
    }

    if (held.length === 0) {
      const pile = this.piles.find((p) => p.col === col && p.row === row);
      if (pile && this.washerRoom() > 0) {
        const item = pile.items.pop()!;
        if (pile.items.length === 0) this.piles.splice(this.piles.indexOf(pile), 1);
        return take(item, 'take');
      }
      if (slot?.item && slot.item.state !== 'wet') return take(this.line.takeOff(slot), 'unhang');
      if (this.isNext(player, COOP_WASHER_CELL) && this.washerState === 'done') {
        held.push(...this.washer.splice(0));
        this.washerState = 'open';
        return event('unload', held[0]);
      }
      if (this.isNext(player, COOP_WASHER_CELL) && this.washerState === 'open' && this.washer.length > 0) return take(this.washer.pop()!, 'take');
      if (slot?.item) return take(this.line.takeOff(slot), 'unhang'); // still wet: hung by mistake
      return null;
    }

    // carrying a clean basket
    const wet = held.findIndex((i) => i.state === 'wet');
    if (slot) {
      if (wet >= 0 && (!slot.item || slot.item.state !== 'wet')) {
        const item = held.splice(wet, 1)[0];
        const old = slot.item ? this.line.takeOff(slot) : null;
        // a dry thing comes down into the basket, a dirty one drops to the floor
        if (old?.state === 'dirty') this.addToPile(col, row, old);
        else if (old) held.push(old);
        this.line.hangOn(slot, item);
        return event('hang', item);
      }
      if (slot.item && slot.item.state !== 'dirty' && room) return take(this.line.takeOff(slot), 'unhang');
      if (!slot.item) {
        const item = held.pop()!; // only dry ones here
        this.line.hangOn(slot, item);
        return event('putBack', item);
      }
    }
    if (this.isNext(player, this.readyCell)) {
      const dry = held.filter((i) => i.state === 'dry');
      if (dry.length === 0) return null;
      held.splice(0, held.length, ...held.filter((i) => i.state !== 'dry'));
      const points = dry.reduce((sum, i) => sum + CLOTHES[i.type].points, 0) * COOP_POINTS_MULTIPLIER * this.deliverMultiplier;
      return event('deliver', dry[0], points);
    }
    if (!this.houseGone && this.isNext(player, COOP_WASHER_CELL) && this.washerState === 'open' && this.washer.length === 0) {
      if (held.length > this.team.washer || held.some((i) => i.state !== 'wet')) return null;
      this.washer.push(...held.splice(0));
      this.washerState = 'done';
      return event('putBack', this.washer[0]);
    }
    if (this.canLayDown(player) && !this.piles.some((p) => p.col === col && p.row === row)) {
      for (const item of held.splice(0)) this.line.layDown(item, col, row);
      return event('putDown', this.line.ground[this.line.ground.length - 1].item);
    }
    return null;
  }

  /** What a player's action could usefully do right now, and where (see tasks.ts). */
  tasks(player: number): Task[] {
    if (!this.climate.winter || this.houseGone) return this.usualTasks(player);
    const tasks = this.winterTasks(player) ?? this.usualTasks(player);
    // whatever waits in the garden, the jacket comes first
    return this.players[player].jacket ? tasks : tasks.map((task) => (task.col >= COOP_GARDEN_COL ? JACKET_TASK : task));
  }

  private usualTasks(player: number): Task[] {
    if (this.locusts && !this.houseGone && this.outdoors().includes(this.players[player].pos)) return [{ kind: 'hide', col: COOP_GARDEN_COL - 1, row: COOP_GARDEN_DOOR_ROW }];
    const [col, row] = COOP_COVER_CELL;
    // one raccoon at the crank or the gate is enough: the nearer one
    const nearest = (to: CellPos) => {
      const far = (pos: CellPos) => Math.abs(pos.col - to.col) + Math.abs(pos.row - to.row);
      return this.positions.reduce((best, p, i, all) => (far(p) < far(all[best]) ? i : best), 0);
    };
    const { needsCover, needsUncover } = this.line;
    const crank: Task[] = (needsCover || needsUncover) && nearest({ col, row }) === player ? [{ kind: needsCover ? 'cover' : 'uncover', col, row }] : [];
    const pigeons = (this.pigeons?.tasks(player, COOP_BREAD_CELL) ?? []).filter((task) => task.kind === 'payPigeons' || nearest(task) === player);
    const gate = this.line.slots.some((s) => s.item) && nearest(this.gate.outside) === player ? this.gate.tasks() : [];
    return [...pigeons, ...crank, ...gate, ...this.laundryTasks(player)];
  }

  private laundryTasks(player: number): Task[] {
    const held = this.players[player].carrying;
    const at = (kind: Task['kind'], { col, row }: CellPos): Task => ({ kind, col, row });
    const station = (kind: Task['kind'], [col, row]: Cell): Task => ({ kind, col, row });
    if (held[0]?.state === 'dirty') return this.washerState === 'open' && !this.houseGone ? [station('load', COOP_WASHER_CELL)] : [];
    const room = held.length < this.team.basket;
    const slots = this.line.slots;
    if (held.some((i) => i.state === 'wet')) {
      const free = slots.filter((s) => !s.item);
      const usable = free.length ? free : slots.filter((s) => s.item!.state !== 'wet');
      if (usable.length) return usable.map((s) => at(s.item ? 'swap' : 'hang', s));
    }
    const collect = room ? this.line.ground.filter((g) => held.length === 0 || g.item.state !== 'dirty').map((g) => at('pickUp', g)) : [];
    if (room) collect.push(...slots.filter((s) => s.item?.state === 'dry').map((s) => at('unhang', s)));
    if (held.length > 0) {
      if (collect.length) return collect;
      return held.some((i) => i.state === 'dry') ? [station('deliver', this.readyCell)] : [];
    }
    collect.push(...slots.filter((s) => s.item?.state === 'dirty').map((s) => at('unhangDirty', s)));
    if (this.washerState === 'done') collect.push(station('takeWash', COOP_WASHER_CELL));
    if (this.washerRoom() > 0) collect.push(...this.piles.map((p) => at('takeDirty', p)));
    return collect;
  }

  private addDirty(col: number, row: number): void {
    this.addToPile(col, row, { id: this.nextId++, type: this.rng.pick(CLOTHES_TYPES), state: 'dirty' });
  }

  private addToPile(col: number, row: number, item: ClothesItem): void {
    let pile = this.piles.find((p) => p.col === col && p.row === row);
    if (!pile) {
      pile = { col, row, items: [] };
      this.piles.push(pile);
    }
    pile.items.push(item);
  }

  /** The kids come home now and then (not while the floor is full); their clothes fall out of the chute at the end. */
  private updateKids(dt: number): void {
    if (this.arrival) {
      this.arrival.left -= dt;
      if (this.arrival.left > 0) return;
      for (let i = 0; i < this.arrival.items; i++) this.addDirty(COOP_CHUTE_CELL[0], COOP_CHUTE_CELL[1]);
      this.chuteDrops++;
      this.arrival = null;
      return;
    }
    this.kidsLeft -= dt;
    if (this.kidsLeft > 0) return;
    if (this.dirtyCount >= COOP_DIRTY_MAX) {
      this.kidsLeft = 0; // they come once there is room
      return;
    }
    const between = (range: readonly [number, number]) => range[0] + Math.floor(this.rng.next() * (range[1] - range[0] + 1));
    const kids = between(COOP_KIDS_COUNT);
    let items = 0;
    for (let k = 0; k < kids; k++) items += between(COOP_KIDS_ITEMS);
    this.arrival = { kids, items, left: COOP_KIDS_TIME, total: COOP_KIDS_TIME };
    this.arrivals++;
    this.kidsLeft += COOP_KIDS_INTERVAL / this.tempo / this.team.laundry;
  }

  /** Whether any dirty thing is still around that could join the wash. */
  private moreDirty(): boolean {
    const dirty = (i: ClothesItem | null | undefined) => i?.state === 'dirty';
    return this.dirtyCount > 0 || this.players.some((p) => dirty(p.carrying[0])) || this.line.slots.some((s) => dirty(s.item)) || this.line.ground.some((g) => dirty(g.item));
  }

  private updateWasher(dt: number): void {
    if (this.washerState === 'open') {
      // starts when full, or with less when there is nothing more to wash
      if (this.washer.length === 0 || (this.washer.length < this.team.washer && this.moreDirty())) return;
      this.startLeft -= dt;
      if (this.startLeft > 0) return;
      this.washerState = 'washing';
      this.washLeft = this.washTotal;
    } else if (this.washerState === 'washing') {
      this.washLeft -= dt;
      if (this.washLeft <= 0) {
        this.washLeft = 0;
        for (const item of this.washer) {
          item.state = 'wet';
          delete item.sooty;
          delete item.iced;
        }
        this.washerState = 'done';
      }
    }
  }
}
