import type { Task } from './tasks';
import type { CellPos } from './YardModel';

const same = (a: CellPos, b: CellPos) => a.col === b.col && a.row === b.row;

/**
 * The gate of a garden, with one cell of the sidewalk in front of it. Shut it blocks the way; the action in the cell
 * behind it opens it, and it falls shut once nobody stands at it. A raccoon outside scares away the kids with the ball.
 */
export class Gate {
  open = false;
  /** Kids with a ball are coming, or playing in front of the garden. */
  kids = false;
  readonly outside: CellPos;

  /** `inside`: the garden cell behind the gate. */
  constructor(readonly inside: CellPos) {
    this.outside = { col: inside.col, row: inside.row + 1 };
  }

  isInside(cell: CellPos): boolean {
    return same(cell, this.inside);
  }

  isOutside(cell: CellPos): boolean {
    return same(cell, this.outside);
  }

  /** Whether a step goes through the gate, which must be open then; null: it has nothing to do with the gate. */
  allows(from: CellPos, to: CellPos): boolean | null {
    if (!this.isOutside(from) && !this.isOutside(to)) return null;
    return this.open && (this.isInside(from) || this.isInside(to));
  }

  /** The action behind the gate; it can't be shut on somebody outside. */
  turn(players: CellPos[]): 'openGate' | 'closeGate' | null {
    if (this.open && players.some((p) => this.isOutside(p))) return null;
    this.open = !this.open;
    return this.open ? 'openGate' : 'closeGate';
  }

  update(players: CellPos[]): void {
    if (!players.some((p) => this.isInside(p) || this.isOutside(p))) this.open = false;
  }

  /** What keeps the ball out: open the gate, go out and wait there for the kids. */
  tasks(): Task[] {
    if (!this.kids) return [];
    return [this.open ? { kind: 'scare', ...this.outside } : { kind: 'openGate', ...this.inside }];
  }
}
