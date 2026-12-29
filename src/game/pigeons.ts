import { PIGEON_FIRST, PIGEON_INTERVAL, PIGEON_PATIENCE } from '../config';
import type { Rng } from '../core/rng';
import type { ClothesLine } from './ClothesLine';
import type { Task } from './tasks';
import type { CellPos } from './YardModel';

/** The pigeon mafia in one yard. Visits come by the clock, whether the last one was paid or not, so all yards get them together. */
export class PigeonGang {
  phase: 'away' | 'waiting' | 'guarding' = 'away';
  /** Where the boss stands. */
  cell: CellPos;
  /** s they still wait for the bread. */
  patience = 0;
  /** Count the visits, and the ones that ended badly (for the pictures and sounds). */
  visits = 0;
  bombings = 0;
  private next = PIGEON_FIRST;

  constructor(
    private readonly rng: Rng,
    private readonly line: ClothesLine,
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
      this.line.guarded = false;
      this.visits++;
      return;
    }
    if (this.phase !== 'waiting') return;
    this.patience -= dt;
    if (this.patience > 0) return;
    this.phase = 'away';
    this.bombings++;
    this.line.bombard();
  }

  /** Somebody in this cell hands the bread over, if that's what the boss is waiting for there. */
  pay({ col, row }: CellPos): boolean {
    if (this.phase !== 'waiting' || col !== this.cell.col || row !== this.cell.row) return false;
    this.phase = 'guarding';
    this.line.guarded = true;
    return true;
  }

  /** Paying is worth the way only when something clean hangs on the line. */
  tasks(): Task[] {
    if (this.phase !== 'waiting' || !this.line.slots.some((s) => s.item && s.item.state !== 'dirty')) return [];
    return [{ kind: 'payPigeons', ...this.cell }];
  }
}
