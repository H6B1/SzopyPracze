import {
  DISASTER_DURATION,
  DISASTER_HIT_INTERVAL,
  DISASTER_MAX_INTERVAL,
  DISASTER_MIN_INTERVAL,
  DISASTER_SHOVE_INTERVAL,
  DISASTER_STRIKE,
  DISASTER_TYPES,
  DISASTER_WARNING_TIME,
  FIRST_DISASTER_DELAY,
  LOCUST_BITE_INTERVAL,
  LOCUST_BITE_POINTS,
  NEIGHBOUR_LEAVE_TIME,
  NEIGHBOUR_SPEED,
  NEIGHBOUR_SPILL,
  type DisasterType,
} from '../config';
import type { Rng } from '../core/rng';
import type { ClothesItem, ClothesLine, PlacedLaundry } from './ClothesLine';
import type { Gate } from './Gate';
import type { CellPos, Dir } from './YardModel';

/** What a disaster can wreck: the yard of either mode. */
export interface DisasterTarget {
  score: number;
  readonly line: ClothesLine;
  readonly gate: Gate;
  /** Every piece of laundry that isn't in a washer, and where it is. */
  laundry(): PlacedLaundry[];
  /** Makes these pieces disappear, wherever they are. */
  removeLaundry(gone: ReadonlySet<ClothesItem>): void;
  /** The raccoons that aren't in a house. */
  outdoors(): CellPos[];
  /** Pushes raccoons that are outdoors one cell, where they can go. */
  shove(dir: Dir, who?: (pos: CellPos) => boolean): void;
  setLocusts(on: boolean): void;
}

export interface DisasterEvent {
  phase: 'warn' | 'start' | 'end';
  type: DisasterType;
}

/** Something that has just happened in a yard, for the effects. */
export interface Mishap extends CellPos {
  kind: 'soiled' | 'gone' | 'eaten' | 'bite' | 'spill';
  item: ClothesItem | null;
}

const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];

/** Part of the tornado's time after which it stands at `place` (0: left edge of the yards, 1: right edge). */
export function tornadoArrival(place: number): number {
  return 0.2 + 0.6 * place;
}

/** Announces, starts and ends the disasters; every one happens once before any of them comes back. */
export class DisasterScheduler {
  private bag: DisasterType[] = [];
  private type: DisasterType | null = null;
  private phase: 'idle' | 'warn' | 'start' = 'idle';
  private left = FIRST_DISASTER_DELAY;
  private forced: DisasterType | null = null;
  /** Set while something bigger is going on: nothing new starts, what runs still finishes. */
  hold = false;
  /** These don't come any more. */
  readonly banned = new Set<DisasterType>();

  constructor(private readonly rng: Rng) {}

  /** Nothing announced or going on. */
  get idle(): boolean {
    return this.phase === 'idle';
  }

  /** `enabled`: the switch in the settings; switched off, a disaster in progress ends at once. */
  update(dt: number, enabled: boolean): DisasterEvent[] {
    const events: DisasterEvent[] = [];
    const running = this.type;
    if ((!enabled || this.forced) && running) {
      if (this.phase === 'start') events.push({ phase: 'end', type: running });
      this.rest();
    }
    if (!enabled) {
      this.forced = null;
      return events;
    }
    if (this.hold && this.phase === 'idle' && !this.forced) return events;
    this.left -= dt;
    if (this.left > 0 && !this.forced) return events;
    if (this.phase === 'idle') {
      this.type = this.forced ?? this.next();
      this.forced = null;
      this.phase = 'warn';
      this.left = DISASTER_WARNING_TIME;
      events.push({ phase: 'warn', type: this.type });
    } else if (this.phase === 'warn') {
      this.phase = 'start';
      this.left = DISASTER_DURATION[this.type!];
      events.push({ phase: 'start', type: this.type! });
    } else {
      events.push({ phase: 'end', type: this.type! });
      this.rest();
    }
    return events;
  }

  /** This disaster is next, right now (dev API). */
  force(type: DisasterType): void {
    this.forced = type;
  }

  /** No more of this one (the one already going on finishes). */
  ban(type: DisasterType): void {
    this.banned.add(type);
    this.bag = this.bag.filter((t) => t !== type);
  }

  private rest(): void {
    this.phase = 'idle';
    this.type = null;
    this.left = this.rng.range(DISASTER_MIN_INTERVAL, DISASTER_MAX_INTERVAL);
  }

  private next(): DisasterType {
    if (this.bag.length === 0) this.bag = DISASTER_TYPES.filter((type) => !this.banned.has(type));
    return this.bag.splice(Math.floor(this.rng.next() * this.bag.length), 1)[0];
  }
}

/** The neighbour after a party: staggers from one thing to another, and home in the end. */
class Neighbour {
  readonly pos: CellPos;
  private goal: CellPos;

  constructor(private readonly home: CellPos, first: CellPos) {
    this.pos = { ...home };
    this.goal = first;
  }

  goTo(goal: CellPos): void {
    this.goal = goal;
  }

  goHome(): void {
    this.goal = this.home;
  }

  /** True on arrival. */
  update(dt: number): boolean {
    const dc = this.goal.col - this.pos.col;
    const dr = this.goal.row - this.pos.row;
    const dist = Math.hypot(dc, dr);
    const step = NEIGHBOUR_SPEED * dt;
    if (dist <= step) {
      Object.assign(this.pos, { col: this.goal.col, row: this.goal.row });
      return true;
    }
    this.pos.col += (dc / dist) * step;
    this.pos.row += (dr / dist) * step;
    return false;
  }
}

/** One disaster wrecking one yard. Pure logic; the same `rng` seed does the same to every yard. */
export class YardDisaster {
  /** Who staggers about in the garden (only in that disaster). */
  readonly neighbour: Neighbour | null = null;
  private time = 0;
  private before = 0;

  /** `place`: where the yard is among all of them (0..1 from the left), for the tornado's way. */
  constructor(
    readonly type: DisasterType,
    private readonly target: DisasterTarget,
    private readonly rng: Rng,
    private readonly place: number,
  ) {
    if (type === 'neighbour') this.neighbour = new Neighbour(target.gate.outside, target.gate.inside);
    if (type === 'locusts') target.setLocusts(true);
  }

  end(): void {
    if (this.type === 'locusts') this.target.setLocusts(false);
  }

  update(dt: number): Mishap[] {
    this.before = this.time;
    this.time += dt;
    const { target } = this;
    switch (this.type) {
      case 'birds':
        if (this.strikes(DISASTER_STRIKE.birds)) return this.soil(this.clean());
        return this.every(DISASTER_HIT_INTERVAL.birds) ? this.soil(this.oneOf(this.clean())) : [];
      case 'diesel':
        if (!this.strikes(DISASTER_STRIKE.diesel)) return [];
        target.laundry().forEach(({ item }) => (item.sooty = true));
        return this.soil(this.clean());
      case 'tornado': {
        const arrival = DISASTER_DURATION.tornado * tornadoArrival(this.place);
        if (Math.abs(this.time - arrival) < 1 && this.every(DISASTER_SHOVE_INTERVAL.tornado)) target.shove(this.rng.pick(DIRS));
        return this.strikes(arrival) ? this.remove(target.laundry(), 'gone') : [];
      }
      case 'flood': {
        if (this.time > DISASTER_STRIKE.flood && this.every(DISASTER_SHOVE_INTERVAL.flood)) target.shove(this.rng.pick(DIRS));
        if (!this.strikes(DISASTER_STRIKE.flood)) return [];
        const washedAway = this.remove(target.laundry().filter((l) => l.where === 'ground' || l.where === 'store'), 'gone');
        target.line.soak();
        return washedAway;
      }
      case 'sandstorm':
        if (this.every(DISASTER_SHOVE_INTERVAL.sandstorm)) target.shove('right');
        return this.every(DISASTER_HIT_INTERVAL.sandstorm) ? this.soil(this.oneOf(this.clean().filter((l) => l.where === 'line' || l.where === 'ground'))) : [];
      case 'locusts': {
        const out: Mishap[] = [];
        if (this.every(DISASTER_HIT_INTERVAL.locusts)) {
          out.push(...this.remove(this.oneOf(target.laundry().filter((l) => l.where === 'line' || l.where === 'ground')), 'eaten'));
        }
        if (this.every(LOCUST_BITE_INTERVAL)) {
          for (const pos of target.outdoors()) {
            target.score = Math.max(0, target.score - LOCUST_BITE_POINTS);
            out.push({ kind: 'bite', item: null, ...pos });
          }
        }
        return out;
      }
      case 'neighbour':
        return this.updateNeighbour(dt, this.neighbour!);
    }
  }

  private updateNeighbour(dt: number, neighbour: Neighbour): Mishap[] {
    const { target, rng } = this;
    const { pos } = neighbour;
    if (this.every(DISASTER_SHOVE_INTERVAL.neighbour)) target.shove(rng.pick(DIRS), (p) => Math.hypot(p.col - pos.col, p.row - pos.row) < 0.8);
    const leaving = this.time > DISASTER_DURATION.neighbour - NEIGHBOUR_LEAVE_TIME;
    if (leaving) neighbour.goHome();
    if (!neighbour.update(dt) || leaving) return [];
    const here = this.wreckable().filter((l) => l.col === pos.col && l.row === pos.row).slice(0, NEIGHBOUR_SPILL);
    const things = this.wreckable().filter((l) => !here.includes(l));
    const lineCols = target.line.slots.map((s) => s.col);
    const randomCell = { col: Math.round(rng.range(Math.min(...lineCols), Math.max(...lineCols))), row: Math.floor(rng.next() * (target.gate.inside.row + 1)) };
    const goal: CellPos = things.length > 0 && rng.next() < 0.75 ? rng.pick(things) : randomCell;
    neighbour.goTo({ col: goal.col, row: goal.row });
    const spilled = this.remove(here, 'spill');
    here.forEach(({ item, col }, i) => {
      makeDirty(item);
      target.line.spill(item, col + i - 1);
    });
    return spilled;
  }

  /** What the neighbour can pull down or knock over: only in the garden, not in the house. */
  private wreckable(): PlacedLaundry[] {
    const { line } = this.target;
    return this.target.laundry().filter((l) => (l.where === 'line' || l.where === 'store') && line.inGarden(l.col));
  }

  private clean(): PlacedLaundry[] {
    return this.target.laundry().filter((l) => l.item.state !== 'dirty');
  }

  private oneOf(laundry: PlacedLaundry[]): PlacedLaundry[] {
    return laundry.length > 0 ? [this.rng.pick(laundry)] : [];
  }

  private soil(laundry: PlacedLaundry[]): Mishap[] {
    laundry.forEach(({ item }) => makeDirty(item));
    return laundry.map(({ item, col, row }) => ({ kind: 'soiled', item, col, row }));
  }

  private remove(laundry: PlacedLaundry[], kind: Mishap['kind']): Mishap[] {
    this.target.removeLaundry(new Set(laundry.map((l) => l.item)));
    return laundry.map(({ item, col, row }) => ({ kind, item, col, row }));
  }

  private every(seconds: number): boolean {
    return Math.floor(this.time / seconds) > Math.floor(this.before / seconds);
  }

  private strikes(at: number): boolean {
    return this.before < at && this.time >= at;
  }
}

function makeDirty(item: ClothesItem): void {
  item.state = 'dirty';
  delete item.dried;
}
