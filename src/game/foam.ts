import { FOAM_FALL_TIME, FOAM_FIRST, FOAM_INTERVAL, FOAM_REGROW_TIME, FOAM_RISE_TIME, FOAM_SPREAD, FOAM_TIME } from '../config';
import type { Rng } from '../core/rng';
import { STEPS } from './tasks';
import type { CellPos, Dir } from './YardModel';

const COVERS_FROM = 0.5; // a cell with at least this much foam is slippery and rinses laundry

export interface FoamCell extends CellPos {
  /** Steps from where the foam comes out. */
  distance: number;
  /** 0: none, 1: up to the ears. */
  level: number;
  /** Somebody has walked here in this party: it fills up slower now. */
  trodden: boolean;
}

/** The foam in one yard: comes out of one cell now and then, spreads wherever a raccoon could walk, and goes down again. */
export class Foam {
  readonly cells: FoamCell[];
  /** Counts the parties (for the banner and the sound). */
  parties = 0;
  private readonly byKey: Map<string, FoamCell>;
  private next = FOAM_FIRST;
  /** s since the foam started coming; null: no party. */
  private time: number | null = null;

  constructor(
    private readonly rng: Rng,
    source: CellPos,
    canStep: (from: CellPos, dir: Dir) => boolean,
  ) {
    this.cells = [{ ...source, distance: 0, level: 0, trodden: false }];
    this.byKey = new Map([[key(source), this.cells[0]]]);
    for (const from of this.cells) {
      for (const dir of Object.keys(STEPS) as Dir[]) {
        const to = { col: from.col + STEPS[dir][0], row: from.row + STEPS[dir][1] };
        if (this.byKey.has(key(to)) || !canStep(from, dir)) continue;
        const cell = { ...to, distance: from.distance + 1, level: 0, trodden: false };
        this.cells.push(cell); // the loop goes on with it
        this.byKey.set(key(to), cell);
      }
    }
  }

  /** There is foam, or it is just coming. */
  get active(): boolean {
    return this.time !== null || this.cells.some((c) => c.level > 0);
  }

  update(dt: number): void {
    this.next -= dt;
    if (this.next <= 0) {
      this.next += this.rng.range(FOAM_INTERVAL[0], FOAM_INTERVAL[1]);
      this.time = 0;
      this.parties++;
      for (const c of this.cells) c.trodden = false;
    }
    if (this.time !== null && (this.time += dt) > FOAM_TIME) this.time = null;
    for (const c of this.cells) {
      if (this.time === null) c.level = Math.max(0, c.level - dt / FOAM_FALL_TIME);
      else if (this.time > c.distance * FOAM_SPREAD) c.level = Math.min(1, c.level + dt / (c.trodden ? FOAM_REGROW_TIME : FOAM_RISE_TIME));
    }
  }

  /** No more parties, and this one is over. */
  stop(): void {
    this.next = Infinity;
    this.time = null;
    for (const c of this.cells) c.level = 0;
  }

  covers(cell: CellPos): boolean {
    return (this.byKey.get(key(cell))?.level ?? 0) >= COVERS_FROM;
  }

  /** A raccoon walks out of this cell and leaves a path in the foam. */
  tread(cell: CellPos): void {
    const c = this.byKey.get(key(cell));
    if (!c || c.level === 0) return;
    c.level = 0;
    c.trodden = true;
  }
}

function key({ col, row }: CellPos): string {
  return `${col},${row}`;
}
