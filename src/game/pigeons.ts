import { PIGEON_FIRST, PIGEON_INTERVAL, PIGEON_PATIENCE } from '../config';
import type { Rng } from '../core/rng';
import type { ClothesItem } from './ClothesLine';
import type { Task } from './tasks';
import type { CellPos } from './YardModel';

/** The pigeon mafia in one yard. Visits come by the clock, whether the last one was paid or not, so all yards get them together. */
export class PigeonGang {
  phase: 'away' | 'waiting' = 'away';
  /** Where the boss stands. */
  cell: CellPos;
  /** s they still wait for the bread. */
  patience = 0;
  /** The player who has the bread for this visit. */
  breadWith: number | null = null;
  /** Count the visits, and the ones that ended badly (for the pictures and sounds). */
  visits = 0;
  bombings = 0;
  private next = PIGEON_FIRST;

  constructor(
    private readonly rng: Rng,
    /** The clean laundry they can get at: on the line and in the clean basket. */
    private readonly prey: () => ClothesItem[],
    private readonly cells: readonly (readonly [number, number])[],
  ) {
    this.cell = { col: cells[0][0], row: cells[0][1] };
  }

  update(dt: number): void {
    this.next -= dt;
    if (this.next <= 0) {
      this.next += this.rng.range(PIGEON_INTERVAL[0], PIGEON_INTERVAL[1]);
      const [col, row] = this.rng.pick(this.cells);
      this.cell = { col, row };
      this.phase = 'waiting';
      this.patience = PIGEON_PATIENCE;
      this.visits++;
      this.breadWith = null;
      return;
    }
    if (this.phase !== 'waiting') return;
    this.patience -= dt;
    if (this.patience > 0) return;
    this.leave();
    this.bombings++;
    for (const item of this.prey()) {
      item.state = 'dirty';
      delete item.dried;
    }
  }

  /** No more visits: they fly off for good. */
  stop(): void {
    this.leave();
    this.next = Infinity;
  }

  /** They wait for bread and nobody has fetched it yet. */
  get wantsBread(): boolean {
    return this.phase === 'waiting' && this.breadWith === null;
  }

  /** The player hands the bread over to the boss in this cell; they take it and fly away. */
  pay(player: number, { col, row }: CellPos): boolean {
    if (this.breadWith !== player || col !== this.cell.col || row !== this.cell.row) return false;
    this.leave();
    return true;
  }

  /** Bread that nobody wants any more is eaten on the spot. */
  private leave(): void {
    this.phase = 'away';
    this.breadWith = null;
  }

  /** What to do about them, with the bread at `bread`; worth the way only when there is something clean to lose. */
  tasks(player: number, [col, row]: readonly [number, number]): Task[] {
    if (this.phase !== 'waiting' || this.prey().length === 0) return [];
    if (this.breadWith === null) return [{ kind: 'fetchBread', col, row }];
    return this.breadWith === player ? [{ kind: 'payPigeons', ...this.cell }] : [];
  }
}
