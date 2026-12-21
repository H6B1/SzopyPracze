import {
  CLOTHES,
  COOP_CABINET_CELL,
  COOP_CHUTE_CELL,
  COOP_COLS,
  COOP_DETERGENT_DOSES,
  COOP_DIRTY_MAX,
  COOP_FOLD_TIME,
  COOP_GARDEN_COL,
  COOP_GARDEN_DOOR_ROW,
  COOP_KIDS_COUNT,
  COOP_KIDS_INTERVAL,
  COOP_KIDS_ITEMS,
  COOP_KIDS_TIME,
  COOP_LAUNDRY_COL,
  COOP_LINE_COLS,
  COOP_POINTS_MULTIPLIER,
  COOP_READY_BASKET_CELL,
  COOP_ROOM_DOOR_ROW,
  COOP_ROWS,
  COOP_START,
  COOP_START_PILES,
  COOP_STAIRS_BOTTOM_ROW,
  COOP_STAIRS_COL,
  COOP_TABLE_CELL,
  COOP_WASH_TIME,
  COOP_WASHER_CAPACITY,
  COOP_WASHER_CELL,
  COOP_WASHER_START_DELAY,
  COOP_WINDOW_ROW,
  COOP_WIRE_ROW,
  type ClothesType,
} from '../config';
import type { Rng } from '../core/rng';
import { ClothesLine, type ClothesItem } from './ClothesLine';
import type { CellPos, Dir } from './YardModel';

type Cell = readonly [number, number];

/** What a raccoon holds: one piece of clothing or the detergent bottle. */
export type Carry = ClothesItem | 'detergent' | null;

export type WasherState = 'open' | 'washing' | 'done';

export interface CoopPlayer {
  pos: CellPos;
  carrying: Carry;
}

/** Clothes lying on the floor of the house or the lawn: the dirty piles, and anything put down. */
export interface Pile {
  col: number;
  row: number;
  items: ClothesItem[];
}

/** Something to show and play: which player, what happened, where, and the points. */
export interface CoopEvent {
  player: number;
  kind: 'take' | 'pickUp' | 'putDown' | 'hang' | 'unhang' | 'load' | 'unload' | 'detergent' | 'pour' | 'fold' | 'unfold' | 'sill' | 'deliver';
  item: ClothesItem | null;
  points: number;
  col: number;
  row: number;
}

const CLOTHES_TYPES = Object.keys(CLOTHES) as ClothesType[];
const STATIONS: Cell[] = [COOP_READY_BASKET_CELL, COOP_CABINET_CELL, COOP_WASHER_CELL, COOP_TABLE_CELL];
/** The two cells on both sides of the window sill. */
export const SILL_CELLS: Cell[] = [
  [COOP_GARDEN_COL - 1, COOP_WINDOW_ROW],
  [COOP_GARDEN_COL, COOP_WINDOW_ROW],
];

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
 * Game state of the co-op mode: two raccoons share one house and garden and do all the work themselves.
 * Dirty clothes lie in piles in the room (more fall out of the laundry chute when the kids come home); they go into the washer
 * (3 at a time, needs detergent from the cabinet), then onto the line in the garden (or through the window sill),
 * then, dry, onto the table to fold, and folded into the ready basket for points.
 * Anything in the paws can be put down on the floor when the action has nothing else to do (so nobody gets stuck).
 * Pure logic driven by `update(dt)`.
 */
export class CoopModel {
  readonly players: CoopPlayer[];
  readonly piles: Pile[] = [];
  /** The drying line in the garden, with the weather (same as in versus). */
  readonly line: ClothesLine;
  score = 0;

  // washer
  readonly washer: ClothesItem[] = [];
  washerState: WasherState = 'open';
  /** Washes left on the detergent in the washer; at 0 it won't start until somebody pours more. */
  doses: number;
  washLeft = 0;
  readonly washTotal: number;
  /** s until a partly loaded washer starts by itself. */
  startLeft = 0;

  // table and window sill
  table: ClothesItem | null = null;
  foldLeft = 0;
  readonly foldTotal: number;
  sill: ClothesItem | null = null;

  /** Counts the drops from the chute (the view shakes the chute when it changes). */
  chuteDrops = 0;
  /** The kids coming home: off the bus, up the stairs; at the end their clothes fall out of the chute. */
  arrival: { kids: number; items: number; left: number; total: number } | null = null;
  /** Counts the arrivals (each one is a new bus for the view). */
  arrivals = 0;
  private kidsLeft: number;
  private nextId = 1;
  private events: CoopEvent[] = [];

  /** `rng`: clothes, chute and detergent; `obstacleRng`: which clothes the obstacles hit. */
  constructor(
    private readonly rng: Rng,
    obstacleRng: Rng,
    private readonly tempo: number,
    puddles = true,
  ) {
    this.players = COOP_START.map(([col, row]) => ({ pos: { col, row }, carrying: null }));
    this.line = new ClothesLine(
      obstacleRng,
      tempo,
      COOP_LINE_COLS.map((col) => ({ col, row: COOP_WIRE_ROW })),
      { row: COOP_WIRE_ROW + 1, minCol: COOP_GARDEN_COL, maxCol: COOP_COLS - 1 },
      puddles,
    );
    for (const [col, row, count] of COOP_START_PILES) {
      for (let i = 0; i < count; i++) this.addDirty(col, row);
    }
    this.doses = this.randomDoses();
    this.washTotal = COOP_WASH_TIME / tempo;
    this.foldTotal = COOP_FOLD_TIME / tempo;
    this.kidsLeft = COOP_KIDS_INTERVAL / tempo;
  }

  /** Dirty clothes lying on the floor. */
  get dirtyCount(): number {
    return this.piles.reduce((n, p) => n + p.items.filter((i) => i.state === 'dirty').length, 0);
  }

  /** The washer has clothes in it but no detergent: it waits for somebody to pour some. */
  get needsDetergent(): boolean {
    return this.doses <= 0 && this.washerState === 'open' && this.washer.length > 0;
  }

  update(dt: number): void {
    this.line.update(dt);
    this.updateKids(dt);
    this.updateWasher(dt);
    if (this.table?.state === 'dry') {
      this.foldLeft -= dt;
      if (this.foldLeft <= 0) {
        this.foldLeft = 0;
        this.table.state = 'folded';
      }
    }
  }

  /** Events since the last call (for popups and sounds). */
  takeEvents(): CoopEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  move(player: number, dir: Dir): boolean {
    const p = this.players[player].pos;
    const to = {
      col: p.col + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0),
      row: p.row + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0),
    };
    if (to.col < 0 || to.col >= COOP_COLS || to.row < 0 || to.row >= COOP_ROWS) return false;
    if (isCoopStation(to.col, to.row) || isCoopStairs(to.col, to.row) || coopWallBetween(p, to)) return false;
    p.col = to.col;
    p.row = to.row;
    return true;
  }

  /** Whether the player stands next to a station (sharing a side, with no wall between). */
  isNext(player: number, [col, row]: Cell): boolean {
    const p = this.players[player].pos;
    return Math.abs(col - p.col) + Math.abs(row - p.row) === 1 && !coopWallBetween(p, { col, row });
  }

  atSill(player: number): boolean {
    const p = this.players[player].pos;
    return SILL_CELLS.some(([c, r]) => c === p.col && r === p.row);
  }

  /** The single context action of a player. */
  action(player: number): CoopEvent | null {
    const pl = this.players[player];
    const { col, row } = pl.pos;
    const c = pl.carrying;
    const event = (kind: CoopEvent['kind'], item: ClothesItem | null, points = 0): CoopEvent => {
      this.score += points;
      const e = { player, kind, item, points, col, row };
      this.events.push(e);
      return e;
    };
    const take = (item: ClothesItem, kind: CoopEvent['kind']) => {
      pl.carrying = item;
      return event(kind, item);
    };
    const put = () => {
      pl.carrying = null;
    };

    if (!c) {
      const g = this.line.groundAt(col, row);
      if (g >= 0) return take(this.line.ground.splice(g, 1)[0].item, 'pickUp');
      const pile = this.piles.find((p) => p.col === col && p.row === row && p.items.length > 0);
      if (pile) {
        const item = pile.items.pop()!;
        if (pile.items.length === 0) this.piles.splice(this.piles.indexOf(pile), 1);
        return take(item, item.state === 'dirty' ? 'take' : 'pickUp');
      }
      const slot = this.line.slotAt(col, row);
      if (slot?.item && slot.item.state !== 'wet') {
        const item = slot.item;
        slot.item = null;
        return take(item, 'unhang');
      }
      if (this.atSill(player) && this.sill) {
        const item = this.sill;
        this.sill = null;
        return take(item, 'sill');
      }
      if (this.isNext(player, COOP_WASHER_CELL) && this.washerState === 'done') {
        const item = this.washer.shift()!;
        if (this.washer.length === 0) this.washerState = 'open';
        return take(item, 'unload');
      }
      if (this.isNext(player, COOP_TABLE_CELL) && this.table?.state === 'folded') {
        const item = this.table;
        this.table = null;
        return take(item, 'unfold');
      }
      if (this.isNext(player, COOP_CABINET_CELL)) {
        pl.carrying = 'detergent';
        return event('detergent', null);
      }
      return null;
    }

    if (c === 'detergent') {
      if (this.isNext(player, COOP_WASHER_CELL) && this.doses <= 0) {
        put();
        this.doses = this.randomDoses();
        return event('pour', null);
      }
      if (this.isNext(player, COOP_CABINET_CELL)) {
        put();
        return event('detergent', null);
      }
      return null;
    }

    // carrying clothes
    const slot = this.line.slotAt(col, row);
    if (c.state === 'wet' && slot && (!slot.item || slot.item.state !== 'wet')) {
      pl.carrying = slot.item; // a dry or dirty item there is swapped into the paws
      this.line.hangOn(slot, c);
      return event('hang', c);
    }
    if (c.state === 'dirty' && this.isNext(player, COOP_WASHER_CELL) && this.washerState === 'open' && this.washer.length < COOP_WASHER_CAPACITY) {
      put();
      this.washer.push(c);
      this.startLeft = this.washer.length >= COOP_WASHER_CAPACITY ? 0 : COOP_WASHER_START_DELAY;
      return event('load', c);
    }
    if (c.state === 'dry' && this.isNext(player, COOP_TABLE_CELL) && (!this.table || this.table.state === 'folded')) {
      pl.carrying = this.table; // folded clothes on the table are swapped into the paws
      this.table = c;
      this.foldLeft = this.foldTotal;
      return event('fold', c);
    }
    if (c.state === 'folded' && this.isNext(player, COOP_READY_BASKET_CELL)) {
      put();
      return event('deliver', c, CLOTHES[c.type].points * COOP_POINTS_MULTIPLIER);
    }
    if (this.atSill(player) && !this.sill) {
      put();
      this.sill = c;
      return event('sill', c);
    }
    // nothing else to do here: put it down on the floor (it can be picked up again);
    // not next to a station or at the sill, where the action already has a job
    if (this.atSill(player) || STATIONS.some((cell) => this.isNext(player, cell))) return null;
    put();
    this.addToPile(col, row, c);
    return event('putDown', c);
  }

  private randomDoses(): number {
    const [min, max] = COOP_DETERGENT_DOSES;
    return min + Math.floor(this.rng.next() * (max - min + 1));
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
    this.kidsLeft += COOP_KIDS_INTERVAL / this.tempo;
  }

  private updateWasher(dt: number): void {
    if (this.washerState === 'open' && this.washer.length > 0) {
      this.startLeft -= dt;
      if (this.startLeft <= 0 && this.doses > 0) {
        this.doses--;
        this.washerState = 'washing';
        this.washLeft = this.washTotal;
      }
    } else if (this.washerState === 'washing') {
      this.washLeft -= dt;
      if (this.washLeft <= 0) {
        this.washLeft = 0;
        for (const item of this.washer) item.state = 'wet';
        this.washerState = 'done';
      }
    }
  }
}
