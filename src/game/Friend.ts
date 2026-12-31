import {
  CLEAN_BASKET_CELL,
  CLOTHES,
  DIRTY_BASKET_CELL,
  DRY_CRATE_CELL,
  FRIEND_ACT_PAUSE,
  FRIEND_CHAT_TIME,
  FRIEND_PATIENCE,
  FRIEND_SPEED,
  GARDEN_ROWS,
  GATE_COL,
  POINTS,
} from '../config';
import type { FriendAnimal } from './animals';
import type { CellPos, ClothesItem, YardEvent, YardModel } from './YardModel';

/** One step of the friend's work: go somewhere and use it. */
type Job =
  | { kind: 'unhang'; slot: number } // dry or dirty clothes off the line
  | { kind: 'take' } // wet clothes from the clean basket
  | { kind: 'pickUp'; id: number } // clothes lying on the lawn
  | { kind: 'hang'; slot: number }
  | { kind: 'deliver' } // dry clothes into the crate
  | { kind: 'returnDirty' }
  | { kind: 'putBack' }; // wet clothes with nowhere to hang go back to the clean basket

export type FriendPhase = 'arrive' | 'work' | 'leave' | 'gone';

const STREET: CellPos = { col: GATE_COL, row: GARDEN_ROWS + 0.7 }; // on the sidewalk in front of the gate
const GATE: CellPos = { col: GATE_COL, row: GARDEN_ROWS - 0.55 }; // just inside the gate
const HELLO: CellPos = { col: GATE_COL + 0.55, row: GARDEN_ROWS - 1.25 }; // says hello next to the gate (not on the player's start cell)

/** Where the friend stands to use something (in front of the baskets, beside the crate, just in front of a line slot). */
function standAt(job: Job, m: YardModel): CellPos {
  switch (job.kind) {
    case 'unhang':
    case 'hang': {
      const s = m.slots[job.slot];
      return { col: s.col, row: s.row + 0.3 };
    }
    case 'take':
    case 'putBack':
      return { col: CLEAN_BASKET_CELL[0], row: CLEAN_BASKET_CELL[1] + 0.62 };
    case 'returnDirty':
      return { col: DIRTY_BASKET_CELL[0], row: DIRTY_BASKET_CELL[1] + 0.62 };
    case 'deliver':
      return { col: DRY_CRATE_CELL[0] - 0.62, row: DRY_CRATE_CELL[1] };
    case 'pickUp': {
      const g = m.ground.find((x) => x.item.id === job.id);
      return g ? { col: g.col, row: g.row } : { ...HELLO };
    }
  }
}

/**
 * A friend (another animal: a fox, a bunny...) drops by: comes in through the gate, chats for a moment,
 * does a few jobs for the player (the points go to the player) and leaves.
 * A job counts as done when the clothes are hung, handed in or returned to the dirty basket.
 * The friend checks every job again on arrival, so the player can't get in the way.
 */
export class Friend {
  pos: CellPos = { ...STREET };
  phase: FriendPhase = 'arrive';
  carrying: ClothesItem | null = null;
  /** Talking (speech bubble): when greeting, and while waiting with nothing to do. */
  talking = false;

  private path: CellPos[] = [{ ...GATE }, { ...HELLO }];
  private job: Job | null = null;
  private wait = 0; // s of the current pause (chatting, using a station)
  private idle = 0; // s spent with nothing to do
  private from: CellPos = { ...STREET };
  private legT = 0;
  private legTime = 0;

  constructor(
    private readonly m: YardModel,
    private readonly tempo: number,
    private jobsLeft: number,
    /** Which animal drops by. */
    readonly animal: FriendAnimal,
  ) {}

  update(dt: number): YardEvent[] {
    if (this.phase === 'gone') return [];
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait > 0) return [];
      this.talking = false;
    }
    if (this.path.length > 0) {
      this.walk(dt);
      if (this.path.length > 0) return [];
      return this.arrived();
    }
    if (this.phase === 'work') return this.work(dt);
    return [];
  }

  private walk(dt: number): void {
    const to = this.path[0];
    if (this.legT === 0) {
      this.from = { ...this.pos };
      const dist = Math.hypot(to.col - this.from.col, to.row - this.from.row);
      this.legTime = Math.max(0.05, dist / (FRIEND_SPEED * this.tempo));
    }
    this.legT = Math.min(1, this.legT + dt / this.legTime);
    this.pos = { col: this.from.col + (to.col - this.from.col) * this.legT, row: this.from.row + (to.row - this.from.row) * this.legT };
    if (this.legT < 1) return;
    this.legT = 0;
    this.path.shift();
  }

  private goTo(...points: CellPos[]): void {
    this.legT = 0;
    this.path = points;
  }

  private arrived(): YardEvent[] {
    switch (this.phase) {
      case 'arrive': // say hello first
        this.talking = true;
        this.wait = FRIEND_CHAT_TIME;
        this.phase = 'work';
        return [];
      case 'leave':
        this.phase = 'gone';
        return [];
      default:
        return this.useStation();
    }
  }

  private work(dt: number): YardEvent[] {
    if (this.jobsLeft <= 0 && !this.carrying) {
      this.leave();
      return [];
    }
    const job = this.nextJob();
    if (!job) {
      // nothing to do right now: chat a bit, then go home (with wet clothes, put them back first)
      this.idle += dt;
      this.talking = true;
      if (this.idle >= FRIEND_PATIENCE) {
        if (this.carrying) this.start({ kind: 'putBack' });
        else this.leave();
      }
      return [];
    }
    this.idle = 0;
    this.talking = false;
    this.start(job);
    return [];
  }

  private start(job: Job): void {
    this.job = job;
    this.goTo(standAt(job, this.m));
  }

  private leave(): void {
    this.phase = 'leave';
    this.talking = false;
    this.goTo({ ...GATE }, { ...STREET });
  }

  /** The most useful job now: finish what is in the paws, then dry clothes, dirty ones, the lawn, the clean basket. */
  private nextJob(): Job | null {
    const m = this.m;
    const c = this.carrying;
    const freeSlot = () => {
      const i = m.slots.findIndex((s) => !s.item);
      return i >= 0 ? i : m.slots.findIndex((s) => s.item?.state === 'dry' || s.item?.state === 'dirty');
    };
    if (c) {
      if (c.state === 'dry') return { kind: 'deliver' };
      if (c.state === 'dirty') return { kind: 'returnDirty' };
      const slot = freeSlot();
      return slot >= 0 ? { kind: 'hang', slot } : null;
    }
    if (this.jobsLeft <= 0) return null;
    const dry = m.slots.findIndex((s) => s.item?.state === 'dry');
    if (dry >= 0) return { kind: 'unhang', slot: dry };
    const dirty = m.slots.findIndex((s) => s.item?.state === 'dirty');
    if (dirty >= 0) return { kind: 'unhang', slot: dirty };
    if (m.ground.length > 0) return { kind: 'pickUp', id: m.ground[0].item.id };
    if (m.cleanBasket.length > 0 && m.slots.some((s) => !s.item)) return { kind: 'take' };
    return null;
  }

  /** At the spot of the current job: do it if it still makes sense (the player may have been faster). */
  private useStation(): YardEvent[] {
    const m = this.m;
    const job = this.job;
    this.job = null;
    if (!job) return [];
    const done = (kind: YardEvent['kind'], item: ClothesItem, points: number, counts: boolean): YardEvent[] => {
      m.score += points;
      if (counts) this.jobsLeft--;
      this.wait = FRIEND_ACT_PAUSE / this.tempo;
      return [{ kind, item, points, col: this.pos.col, row: this.pos.row }];
    };
    const c = this.carrying;
    switch (job.kind) {
      case 'unhang': {
        const s = m.slots[job.slot];
        if (c || !s.item || s.item.state === 'wet') return [];
        this.carrying = s.item;
        s.item = null;
        return done('unhang', this.carrying, POINTS.collectDry, false);
      }
      case 'take': {
        if (c || m.cleanBasket.length === 0) return [];
        this.carrying = m.cleanBasket.shift()!;
        return done('take', this.carrying, POINTS.takeFromBasket, false);
      }
      case 'pickUp': {
        const i = m.ground.findIndex((g) => g.item.id === job.id);
        if (c || i < 0) return [];
        this.carrying = m.ground.splice(i, 1)[0].item;
        return done('pickUp', this.carrying, 0, false);
      }
      case 'hang': {
        const s = m.slots[job.slot];
        if (c?.state !== 'wet' || s.item?.state === 'wet') return [];
        this.carrying = s.item; // a dry or dirty item there is swapped into the paws, like the player does
        m.hangOn(s, c);
        return done('hang', c, POINTS.hangOnLine, true);
      }
      case 'deliver':
        if (c?.state !== 'dry') return [];
        this.carrying = null;
        return done('deliver', c, CLOTHES[c.type].points * m.deliverMultiplier, true);
      case 'returnDirty':
        if (c?.state !== 'dirty') return [];
        this.carrying = null;
        m.dirtyBasket.push(c);
        return done('returnDirty', c, 0, true);
      case 'putBack':
        if (!c) return [];
        this.carrying = null;
        m.cleanBasket.unshift(c);
        this.leave();
        return [];
    }
  }
}
