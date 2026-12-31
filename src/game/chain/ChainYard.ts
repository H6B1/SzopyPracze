import { CHAIN, type ChainStage } from '../../config';
import type { Rng } from '../../core/rng';
import { STEPS } from '../tasks';
import type { CellPos, Dir } from '../YardModel';
import type { Terrain } from './terrain';

export type CellState = 'grass' | 'hole' | 'manure' | 'seeds' | 'wet' | 'tall' | 'eaten';

export interface LawnCell extends CellPos {
  state: CellState;
  /** Under water in the downpour. */
  puddle: boolean;
  /** s until the grass shoots up (0: not growing). */
  grows: number;
}

export type ActorKind = 'dog' | 'gorilla' | 'gardener' | 'cow' | 'ufo';

/** A visitor; `x`, `y` are in cells (whole numbers: the middle of a cell), and may lie outside the garden. */
export interface Actor {
  id: number;
  kind: ActorKind;
  x: number;
  y: number;
  /** px above the ground. */
  alt: number;
  /** 1: looks to the right. */
  face: 1 | -1;
  /** Which dog or cow it is. */
  look: number;
  mode: 'idle' | 'walk' | 'work' | 'chase' | 'leave' | 'beamed';
  to: { x: number; y: number };
  speed: number; // cells per s
  left: number; // s of the current work
  target: LawnCell | null;
  eaten: number;
}

/** Manure flying from the gorilla to a cell. */
export interface Throw {
  from: { x: number; y: number };
  cell: LawnCell;
  t: number; // 0..1
}

/** A piece of the house lying on the lawn. */
export interface Debris {
  cell: LawnCell;
  left: number;
}

/** Something to show or play. */
export type ChainYardEvent =
  | { kind: 'dig' | 'splat' | 'sow' | 'grow' | 'chomp' | 'shoo' | 'stun' | 'beam' | 'debris'; x: number; y: number }
  | { kind: 'mark' }
  | { kind: 'laser' };

/** What the lawn needs to know about the game around it. */
export interface ChainHost {
  /** The cells of the lawn. */
  lawn: readonly CellPos[];
  /** Columns of the lawn: the first and the last one. */
  cols: readonly [number, number];
  /** The raccoons who are out in the open. */
  players(): { id: number; pos: CellPos }[];
  canStep(from: CellPos, dir: Dir): boolean;
  step(player: number, dir: Dir): void;
  /** The downpour is real rain for the laundry. */
  setRain(on: boolean): void;
}

const DIRS = Object.keys(STEPS) as Dir[];
const THROW_TIME = 0.8;
const DOG_SPEED = 4;
const WALK_SPEED = 3.5;
const CHASE_SPEED = 6;
const FLEE_SPEED = 7;
const GROW_SPREAD = 3; // s over which the cells shoot up
const UFO_HOVER = 210; // px
const UFO_AIM = 290; // px: above the roof for the shot
const BEAM_TIME = 2;

/** The moments of the finale, s from its start. */
const UFO_AT = { beam: 2, flee: 2.8, aim: 4.4, mark: 5.3, fire: 5.3 + CHAIN.house.markTime, go: 9.2, done: 11 };

const near = (a: CellPos, b: CellPos) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

/**
 * The chain reaction on one lawn: the state of every cell, the visitors and what they do to the players.
 * Pure logic driven by `update(dt)`; the view draws what it finds here.
 */
export class ChainYard implements Terrain {
  readonly cells: LawnCell[];
  readonly actors: Actor[] = [];
  readonly throws: Throw[] = [];
  readonly debris: Debris[] = [];
  private events: ChainYardEvent[] = [];
  private stage: ChainStage | null = null;
  private time = 0; // s into the stage
  private nextId = 1;
  private goal = 0;
  private count = 0;
  private interval = 1;
  private nextIn = 0;
  private shooLeft = 0;
  private queue: LawnCell[] = [];
  private stuns: number[] = [];
  private delays: number[] = [];
  private pending: (Dir | null)[] = [];
  private ignoreCows = false;
  private ufoStep = 0;

  constructor(
    private readonly host: ChainHost,
    private readonly rng: Rng,
  ) {
    this.cells = host.lawn.map(({ col, row }) => ({ col, row, state: 'grass', puddle: false, grows: 0 }));
  }

  takeEvents(): ChainYardEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---- what it does to the players ----

  blocked({ col, row }: CellPos): boolean {
    return !this.ignoreCows && this.actors.some((a) => a.kind === 'cow' && a.mode === 'work' && a.x === col && a.y === row);
  }

  slippery(pos: CellPos): boolean {
    const cell = this.cellAt(pos);
    return !!cell && (cell.state === 'manure' || cell.puddle);
  }

  /** Where the raccoons seeing stars stand. */
  get dazed(): CellPos[] {
    return this.host.players().filter((p) => this.stunned(p.id)).map((p) => p.pos);
  }

  stunned(player: number): boolean {
    return (this.stuns[player] ?? 0) > 0;
  }

  /**
   * A player's controls, as far as the lawn lets them through: nothing while stunned; after a step into a hole or
   * tall grass the next one has to wait (it is remembered, not lost).
   */
  filter(player: number, cmd: { move: Dir | null; action: boolean }): { move: Dir | null; action: boolean } {
    if (this.stunned(player)) {
      this.pending[player] = null;
      return { move: null, action: false };
    }
    if (cmd.move) this.pending[player] = cmd.move;
    if ((this.delays[player] ?? 0) > 0) return { move: null, action: cmd.action };
    const move = this.pending[player] ?? null;
    this.pending[player] = null;
    return { move, action: cmd.action };
  }

  /** The player has made a step and stands on `pos` now. */
  stepped(player: number, pos: CellPos): void {
    const state = this.cellAt(pos)?.state;
    this.delays[player] = state === 'hole' ? CHAIN.slow.hole : state === 'tall' ? CHAIN.slow.tall : 0;
  }

  private stun(player: number, seconds: number, pos: CellPos): void {
    this.stuns[player] = seconds;
    this.events.push({ kind: 'stun', x: pos.col, y: pos.row });
  }

  // ---- the stages ----

  begin(stage: ChainStage): void {
    this.stage = stage;
    this.time = 0;
    this.count = 0;
    this.nextIn = 0.8;
    if (stage === 'dogs') {
      this.goal = this.digGoal;
      const n = this.between(CHAIN.dogs);
      this.interval = Math.max(0.5, (CHAIN.pace * n) / this.goal - 0.6); // s of digging one hole
      for (let i = 0; i < n; i++) this.add('dog', this.edge(), i);
    } else if (stage === 'gorilla') {
      this.queue = this.shuffled(this.all('hole'));
      this.goal = Math.ceil(this.queue.length * CHAIN.manureGoal);
      this.interval = CHAIN.pace / Math.max(1, this.goal * 1.4); // some throws go astray
      this.add('gorilla', this.edge(1));
    } else if (stage === 'gardener') {
      // row by row, to and fro
      this.queue = [...this.all('hole'), ...this.all('manure')].sort((a, b) => a.row - b.row || (a.row % 2 ? b.col - a.col : a.col - b.col));
      this.interval = Math.max(0.15, CHAIN.pace / Math.max(1, this.queue.length) - 0.35); // s of sowing one cell
      this.shooLeft = 1.5;
      this.add('gardener', this.edge(-1));
    } else if (stage === 'downpour') {
      const puddles = this.shuffled([...this.cells]).slice(0, Math.round(this.cells.length * CHAIN.puddles));
      puddles.forEach((c) => (c.puddle = true));
      this.queue = this.shuffled(this.all('seeds'));
      this.interval = CHAIN.pace / Math.max(1, this.queue.length);
      this.host.setRain(true);
    } else if (stage === 'turbo') {
      this.all('wet').forEach((c) => (c.grows = 0.3 + this.rng.next() * GROW_SPREAD));
    } else if (stage === 'cows') {
      const tall = this.all('tall').length;
      this.goal = Math.floor(tall * CHAIN.grassLeft); // tall cells left
      const n = this.between(CHAIN.cows);
      this.interval = Math.max(0.8, (CHAIN.pace * n) / Math.max(1, tall - this.goal) - 0.8); // s of eating one cell
      for (let i = 0; i < n; i++) this.add('cow', this.edge(), i);
    } else {
      this.ufoStep = 0;
      if (!this.actors.some((a) => a.kind === 'cow' && a.mode !== 'leave')) this.add('cow', this.edge(), 0);
      this.add('ufo', { x: this.middle.x, y: -4 }).alt = 500;
    }
  }

  /** Whether the stage has done its work (the finale: whether it's over). */
  get done(): boolean {
    switch (this.stage) {
      case 'dogs':
        return this.all('hole').length >= this.goal;
      case 'gorilla':
        return this.count >= this.goal;
      case 'gardener':
        return this.queue.length === 0 && !this.actors.some((a) => a.kind === 'gardener' && a.target);
      case 'downpour':
        return this.all('seeds').length === 0;
      case 'turbo':
        return !this.cells.some((c) => c.state === 'wet');
      case 'cows':
        return this.all('tall').length <= this.goal;
      default:
        return this.time >= UFO_AT.done;
    }
  }

  /** Ends the stage: the lawn is left as if the goal had been reached, the visitors go home. */
  finish(): void {
    const stage = this.stage;
    if (!stage) return;
    this.apply(stage);
    this.throws.length = 0;
    this.queue = [];
    if (stage === 'downpour') {
      this.cells.forEach((c) => (c.puddle = false));
      this.host.setRain(false);
    }
    // the cows stay for the finale; everybody else goes
    for (const a of this.actors) if (a.kind !== 'cow' || stage === 'ufo') this.leave(a);
    this.stage = null;
  }

  /** What a stage does to the lawn, at once (also to jump straight to a later stage). */
  apply(stage: ChainStage): void {
    if (stage === 'dogs') {
      const missing = this.digGoal - this.cells.filter((c) => c.state !== 'grass').length;
      this.shuffled(this.all('grass')).slice(0, Math.max(0, missing)).forEach((c) => (c.state = 'hole'));
    } else if (stage === 'gorilla') {
      const holes = this.shuffled(this.all('hole'));
      holes.slice(0, Math.max(0, Math.ceil((holes.length + this.count) * CHAIN.manureGoal) - this.count)).forEach((c) => (c.state = 'manure'));
    } else if (stage === 'gardener') {
      [...this.all('hole'), ...this.all('manure')].forEach((c) => (c.state = 'seeds'));
    } else if (stage === 'downpour') {
      this.all('seeds').forEach((c) => (c.state = 'wet'));
    } else if (stage === 'turbo') {
      this.all('wet').forEach((c) => Object.assign(c, { state: 'tall', grows: 0 }));
    } else if (stage === 'cows') {
      const tall = this.shuffled(this.all('tall'));
      const keep = Math.floor((tall.length + this.all('eaten').length) * CHAIN.grassLeft);
      tall.slice(keep).forEach((c) => (c.state = 'eaten'));
    } else {
      this.cells.forEach((c) => (c.state = 'grass'));
      this.debris.length = 0;
    }
  }

  /** Jumping in just before the finale: the cows must already be on the lawn. */
  bringCows(): void {
    for (let i = 0; i < this.between(CHAIN.cows); i++) {
      const free = this.shuffled(this.cells.filter((c) => this.canStandOn(c)));
      if (free[0]) Object.assign(this.add('cow', { x: free[0].col, y: free[0].row }, i), { mode: 'work', left: 60, target: free[0] });
    }
  }

  update(dt: number): void {
    this.time += dt;
    this.shooLeft -= dt;
    this.stuns = this.stuns.map((s) => Math.max(0, s - dt));
    this.delays = this.delays.map((s) => Math.max(0, s - dt));
    for (const actor of this.actors) this.act(actor, dt);
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      if (a.mode === 'leave' && a.x === a.to.x && a.y === a.to.y) this.actors.splice(i, 1);
    }
    this.updateThrows(dt);
    this.updateDebris(dt);
    this.updateCells(dt);
    if (this.stage === 'ufo') this.updateFinale();
  }

  private updateCells(dt: number): void {
    if (this.stage === 'downpour') {
      this.nextIn -= dt;
      const cell = this.nextIn <= 0 ? this.queue.pop() : undefined;
      if (cell) {
        cell.state = 'wet';
        this.nextIn += this.interval;
      }
    }
    for (const c of this.cells) {
      if (c.grows === 0 || (c.grows -= dt) > 0) continue;
      c.grows = 0;
      c.state = 'tall';
      this.events.push({ kind: 'grow', x: c.col, y: c.row });
    }
  }

  private act(a: Actor, dt: number): void {
    const arrived = this.walk(a, dt);
    if (a.kind === 'dog') this.actDog(a, dt, arrived);
    else if (a.kind === 'gorilla') this.actGorilla(a, dt);
    else if (a.kind === 'gardener') this.actGardener(a, dt, arrived);
    else if (a.kind === 'cow') this.actCow(a, dt, arrived);
  }

  /** Moves toward `to`; true once there. */
  private walk(a: Actor, dt: number): boolean {
    const dx = a.to.x - a.x;
    const dy = a.to.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return true;
    if (Math.abs(dx) > 0.01) a.face = dx > 0 ? 1 : -1;
    const step = a.speed * dt;
    if (step >= dist) {
      a.x = a.to.x;
      a.y = a.to.y;
      return true;
    }
    a.x += (dx / dist) * step;
    a.y += (dy / dist) * step;
    return false;
  }

  private go(a: Actor, to: { x: number; y: number }, speed: number, mode: Actor['mode'] = 'walk'): void {
    Object.assign(a, { to: { x: to.x, y: to.y }, speed, mode });
  }

  private leave(a: Actor): void {
    if (a.mode === 'leave' || a.mode === 'beamed') return;
    a.target = null;
    this.go(a, this.edge(a.x > this.middle.x ? 1 : -1), a.kind === 'ufo' ? FLEE_SPEED * 1.5 : FLEE_SPEED, 'leave');
  }

  private actDog(a: Actor, dt: number, arrived: boolean): void {
    if (this.stage !== 'dogs' || a.mode === 'leave') return;
    if (a.mode === 'work') {
      a.left -= dt;
      if (a.left > 0) return;
      if (a.target!.state === 'grass') {
        a.target!.state = 'hole';
        this.events.push({ kind: 'dig', x: a.x, y: a.y });
      }
      a.target = null;
      a.mode = 'idle';
    } else if (a.mode === 'walk' && arrived) {
      if (!a.target) a.mode = 'idle'; // only running about
      else Object.assign(a, { mode: 'work', left: this.interval * (0.7 + this.rng.next() * 0.6) });
      return;
    }
    if (a.mode !== 'idle') return;
    const dug = this.all('hole').length + this.actors.filter((o) => o.kind === 'dog' && o.target).length;
    const grass = dug < this.goal ? this.nearest(a, (c) => c.state === 'grass' && !this.claimed(c)) : undefined;
    if (grass) a.target = grass;
    // with enough dug up they just run about, waiting for trouble
    const spot = grass ?? this.pick(this.cells);
    this.go(a, { x: spot.col, y: spot.row }, DOG_SPEED);
  }

  private actGorilla(a: Actor, dt: number): void {
    if (this.stage !== 'gorilla' || a.mode === 'leave') return;
    this.nextIn -= dt;
    if (this.nextIn > 0) return;
    this.nextIn += this.interval;
    // mostly into the holes; now and then at a raccoon or anywhere
    const players = this.host.players().flatMap((p) => this.cellAt(p.pos) ?? []);
    const r = this.rng.next();
    const hole = this.queue.find((c) => c.state === 'hole' && !this.throws.some((t) => t.cell === c));
    const cell = r < 0.18 && players.length ? this.pick(players) : r > 0.92 || !hole ? this.pick(this.cells) : hole;
    a.face = cell.col >= a.x ? 1 : -1;
    this.throws.push({ from: { x: a.x, y: a.y }, cell, t: 0 });
    // he hops about between the throws
    const spot = this.pick(this.cells);
    this.go(a, { x: spot.col, y: spot.row }, 1.5);
  }

  private updateThrows(dt: number): void {
    for (let i = this.throws.length - 1; i >= 0; i--) {
      const shot = this.throws[i];
      shot.t += dt / THROW_TIME;
      if (shot.t < 1) continue;
      this.throws.splice(i, 1);
      const { cell } = shot;
      if (cell.state === 'hole') this.count++;
      if (cell.state === 'hole' || cell.state === 'grass') cell.state = 'manure';
      this.events.push({ kind: 'splat', x: cell.col, y: cell.row });
      for (const p of this.host.players()) if (near(p.pos, cell) === 0) this.stun(p.id, CHAIN.stun.manure, p.pos);
    }
  }

  private actGardener(a: Actor, dt: number, arrived: boolean): void {
    if (this.stage !== 'gardener' || a.mode === 'leave') return;
    const trampler = this.host.players().find((p) => this.cellAt(p.pos)?.state === 'seeds' && !this.stunned(p.id));
    if (a.mode !== 'chase' && trampler && this.shooLeft <= 0) {
      this.shooLeft = CHAIN.shooPause;
      this.go(a, { x: trampler.pos.col, y: trampler.pos.row }, CHASE_SPEED, 'chase');
      this.events.push({ kind: 'shoo', x: a.x, y: a.y });
      return;
    }
    if (a.mode === 'chase') {
      if (!arrived) return;
      const caught = this.host.players().find((p) => Math.abs(p.pos.col - a.x) + Math.abs(p.pos.row - a.y) <= 1);
      if (caught) this.shoo(caught.id, caught.pos);
      a.mode = 'idle';
      if (a.target) this.go(a, { x: a.target.col, y: a.target.row }, WALK_SPEED);
      return;
    }
    if (a.mode === 'work') {
      a.left -= dt;
      if (a.left > 0) return;
      a.target!.state = 'seeds';
      this.events.push({ kind: 'sow', x: a.x, y: a.y });
      a.target = null;
      a.mode = 'idle';
    } else if (a.mode === 'walk' && arrived && a.target) {
      Object.assign(a, { mode: 'work', left: this.interval });
      return;
    }
    if (a.mode !== 'idle') return;
    a.target = this.queue.shift() ?? null;
    if (a.target) this.go(a, { x: a.target.col, y: a.target.row }, WALK_SPEED);
  }

  /** Off the sown field, if there is somewhere to go; then a moment to get over it. */
  private shoo(player: number, pos: CellPos): void {
    const open = DIRS.filter((d) => this.host.canStep(pos, d));
    const dir = open.find((d) => this.cellAt({ col: pos.col + STEPS[d][0], row: pos.row + STEPS[d][1] })?.state !== 'seeds') ?? open[0];
    if (dir) this.host.step(player, dir);
    this.stun(player, CHAIN.stun.gardener, pos);
  }

  private actCow(a: Actor, dt: number, arrived: boolean): void {
    if (this.stage !== 'cows' || a.mode === 'leave') return;
    if (a.mode === 'work') {
      a.left -= dt;
      if (a.left > 0) return;
      if (a.target?.state === 'tall' && this.all('tall').length > this.goal) {
        a.target.state = 'eaten';
        a.eaten++;
        this.events.push({ kind: 'chomp', x: a.x, y: a.y });
      }
      a.target = null;
      a.mode = 'idle';
      // a full cow goes home, as long as a few stay
      if (a.eaten >= 4 && this.actors.filter((o) => o.kind === 'cow' && o.mode !== 'leave').length > 2) this.leave(a);
      return;
    }
    if (a.mode === 'walk' && arrived) {
      // somebody may stand there by now, or another cow may have made this the only way through
      // (the first mouthful takes each cow a different time, so the grass goes cell by cell)
      if (a.target && this.canStandOn(a.target, a)) Object.assign(a, { mode: 'work', left: this.interval * (a.eaten ? 1 : 0.35 + (a.look % 6) * 0.15) });
      else Object.assign(a, { mode: 'idle', target: null });
      return;
    }
    if (a.mode !== 'idle') return;
    const grass = this.nearest(a, (c) => c.state === 'tall' && !this.claimed(c) && this.canStandOn(c, a));
    if (!grass) return;
    a.target = grass;
    this.go(a, { x: grass.col, y: grass.row }, 2.5);
  }

  /**
   * Whether a cow can stand on a cell without locking anybody out: it's free, and every other cell that can be walked
   * to without the cows can still be walked to.
   */
  private canStandOn(cell: LawnCell, cow?: Actor): boolean {
    const players = this.host.players();
    if (players.some((p) => near(p.pos, cell) === 0)) return false;
    const taken = this.actors.filter((a) => a !== cow && a.kind === 'cow' && a.mode === 'work').map((a) => `${a.x},${a.y}`);
    if (taken.includes(`${cell.col},${cell.row}`)) return false;
    const from = players[0]?.pos ?? this.cells.find((c) => c !== cell && !taken.includes(`${c.col},${c.row}`));
    if (!from) return false;
    const reach = (closed: Set<string>) => {
      const seen = new Set([`${from.col},${from.row}`]);
      const open: CellPos[] = [from];
      for (let i = 0; i < open.length; i++) {
        for (const dir of DIRS) {
          if (!this.host.canStep(open[i], dir)) continue;
          const to = { col: open[i].col + STEPS[dir][0], row: open[i].row + STEPS[dir][1] };
          const key = `${to.col},${to.row}`;
          if (seen.has(key) || closed.has(key)) continue;
          seen.add(key);
          open.push(to);
        }
      }
      return seen;
    };
    this.ignoreCows = true;
    const closed = new Set([...taken, `${cell.col},${cell.row}`]);
    const without = reach(new Set());
    const withCows = reach(closed);
    // each cow's cell must also touch the open ground, or it would be cut off when that cow alone moves on
    const touches = [...closed].every((key) => {
      const [col, row] = key.split(',').map(Number);
      return DIRS.some((d) => this.host.canStep({ col, row }, d) && withCows.has(`${col + STEPS[d][0]},${row + STEPS[d][1]}`));
    });
    this.ignoreCows = false;
    return touches && [...without].every((key) => closed.has(key) || withCows.has(key));
  }

  private updateFinale(): void {
    const ufo = this.actors.find((a) => a.kind === 'ufo');
    if (!ufo) return;
    const due = (at: number, step: number) => this.time >= at && this.ufoStep === step && ++this.ufoStep > 0;
    const cows = () => this.actors.filter((a) => a.kind === 'cow' && a.mode !== 'leave');
    const prey = this.actors.find((a) => a.mode === 'beamed');
    if (this.ufoStep === 0) {
      // swoops in over one of the cows
      const cow = cows()[0];
      if (cow) {
        ufo.to = { x: cow.x, y: cow.y };
        ufo.speed = 8;
        ufo.alt = Math.max(UFO_HOVER, 500 - (this.time / UFO_AT.beam) * 300);
      }
      if (due(UFO_AT.beam, 0) && cow) {
        Object.assign(cow, { mode: 'beamed', target: null, to: { x: cow.x, y: cow.y } });
        Object.assign(ufo, { x: cow.x, y: cow.y, to: { x: cow.x, y: cow.y }, alt: UFO_HOVER });
        this.events.push({ kind: 'beam', x: cow.x, y: cow.y });
      }
    } else if (prey) {
      prey.alt = Math.min(1, (this.time - UFO_AT.beam) / BEAM_TIME) * UFO_HOVER;
      if (this.time >= UFO_AT.beam + BEAM_TIME) this.actors.splice(this.actors.indexOf(prey), 1);
    }
    if (due(UFO_AT.flee, 1)) cows().filter((c) => c.mode !== 'beamed').forEach((c) => this.leave(c));
    if (due(UFO_AT.aim, 2)) {
      this.go(ufo, { x: this.middle.x + 1.2, y: -0.5 }, 4);
      ufo.alt = UFO_AIM;
    }
    if (due(UFO_AT.mark, 3)) this.events.push({ kind: 'mark' });
    if (due(UFO_AT.fire, 4)) this.fire();
    if (due(UFO_AT.go, 5)) this.leave(ufo);
  }

  /** The laser hits the house and pieces of it rain down on the back of the lawn. */
  private fire(): void {
    this.events.push({ kind: 'laser' });
    const back = this.shuffled(this.cells.filter((c) => c.row <= 1));
    for (const cell of back.slice(0, CHAIN.house.debris)) {
      this.debris.push({ cell, left: CHAIN.house.debrisTime });
      this.events.push({ kind: 'debris', x: cell.col, y: cell.row });
      for (const p of this.host.players()) if (near(p.pos, cell) === 0) this.stun(p.id, CHAIN.stun.debris, p.pos);
    }
  }

  private updateDebris(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      if ((this.debris[i].left -= dt) <= 0) this.debris.splice(i, 1);
    }
  }

  // ---- helpers ----

  private get digGoal(): number {
    return Math.ceil(this.cells.length * CHAIN.digGoal);
  }

  private get middle(): { x: number; y: number } {
    return { x: (this.host.cols[0] + this.host.cols[1]) / 2, y: 1.5 };
  }

  private add(kind: ActorKind, at: { x: number; y: number }, look = 0): Actor {
    const actor: Actor = { id: this.nextId++, kind, x: at.x, y: at.y, alt: 0, face: 1, look, mode: 'idle', to: { x: at.x, y: at.y }, speed: 0, left: 0, target: null, eaten: 0 };
    this.actors.push(actor);
    return actor;
  }

  /** A spot just off the lawn, on the given side. */
  private edge(side: 1 | -1 = this.rng.next() < 0.5 ? -1 : 1): { x: number; y: number } {
    return { x: side < 0 ? this.host.cols[0] - 2.5 : this.host.cols[1] + 2.5, y: this.rng.next() * 3 };
  }

  private cellAt({ col, row }: CellPos): LawnCell | undefined {
    return this.cells.find((c) => c.col === col && c.row === row);
  }

  private all(state: CellState): LawnCell[] {
    return this.cells.filter((c) => c.state === state);
  }

  private claimed(cell: LawnCell): boolean {
    return this.actors.some((a) => a.target === cell);
  }

  private nearest(from: { x: number; y: number }, fits: (c: LawnCell) => boolean): LawnCell | undefined {
    const far = (c: LawnCell) => Math.hypot(c.col - from.x, c.row - from.y);
    return this.cells.filter(fits).sort((a, b) => far(a) - far(b))[0];
  }

  private pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.rng.next() * items.length)];
  }

  private between([min, max]: readonly [number, number]): number {
    return min + Math.floor(this.rng.next() * (max - min + 1));
  }

  private shuffled<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
}
