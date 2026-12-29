import type { CellPos, Dir } from './YardModel';

/** Something the player's action can do now, at the thing standing or lying in cell (col, row). */
export type TaskKind =
  | 'cover' // unroll the cover over the line before the rain or a bird comes
  | 'uncover' // roll the cover back: wet clothes dry slowly under it
  | 'openGate' // kids with a ball are coming: go and scare them away
  | 'scare' // stand outside the gate until the kids run away (no action needed)
  | 'hide' // locusts: into the house
  | 'jacket' // co-op winter: a jacket from the coat rack before going out
  | 'rescue' // co-op winter: grab the frozen friend
  | 'bringHome' // co-op winter: pull the frozen friend into the house (no action needed)
  | 'fetchBread' // pigeon mafia: bread from the house
  | 'payPigeons' // pigeon mafia: bread for the boss, before the pigeons lose their patience
  | 'takeWet' // washed clothes from the clean basket
  | 'takeWash' // co-op: the whole wash out of the washer
  | 'takeDirty' // co-op: dirty clothes from the floor
  | 'load' // co-op: dirty clothes into the washer
  | 'hang'
  | 'swap' // hang wet clothes in the place of dry (or dirty) ones
  | 'unhang' // dry clothes off the line
  | 'unhangDirty'
  | 'pickUp' // from the lawn
  | 'deliver'
  | 'returnDirty';

/** Why there is nothing to do right now. */
export type WaitKind = 'waitWash' | 'waitDry' | 'waitDirty' | 'waitIced' | 'waitFrozen' | 'waitThaw';

export interface Task extends CellPos {
  kind: TaskKind;
}

/** What the guide needs to know about a game: the same for both modes. */
export interface TaskSource {
  position(player: number): CellPos;
  /** Useful things to do, the ones the action prefers first. */
  tasks(player: number): Task[];
  waiting(player: number): WaitKind;
  /** Whether a raccoon can step from a cell in a direction. */
  canStep(from: CellPos, dir: Dir): boolean;
  wallBetween(a: CellPos, b: CellPos): boolean;
  /** Whether something in `cell` is used from the cell next to it (baskets, machines) instead of standing on it. */
  isStation(cell: CellPos): boolean;
}

/** The next thing to do for a player: the task, the cell to stand in, and whether the raccoon already stands there. */
export interface NextTask {
  task: Task;
  stand: CellPos;
  steps: number;
  ready: boolean;
}

export const STEPS: Record<Dir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** Dangers that can't wait: the way to them comes first, however far. */
export function isUrgent({ kind }: Task): boolean {
  return kind === 'cover' || kind === 'openGate' || kind === 'scare' || kind === 'hide' || kind === 'rescue' || kind === 'bringHome' || kind === 'fetchBread' || kind === 'payPigeons';
}

const DIRS = Object.keys(STEPS) as Dir[];
const key = (c: CellPos) => `${c.col},${c.row}`;

/**
 * The nearest useful task by walking distance. One rule for every action in both modes: baskets and machines are used
 * from a cell next to them, everything else (the line, piles, clothes on the lawn) from its own cell.
 */
export function nextTask(source: TaskSource, player: number): NextTask | null {
  const from = source.position(player);
  const steps = new Map([[key(from), 0]]);
  const queue: CellPos[] = [from];
  for (let i = 0; i < queue.length; i++) {
    for (const dir of DIRS) {
      if (!source.canStep(queue[i], dir)) continue;
      const to = { col: queue[i].col + STEPS[dir][0], row: queue[i].row + STEPS[dir][1] };
      if (steps.has(key(to))) continue;
      steps.set(key(to), steps.get(key(queue[i]))! + 1);
      queue.push(to);
    }
  }
  let best: NextTask | null = null;
  for (const task of source.tasks(player)) {
    // the queue is ordered by distance, so the first fitting cell is the nearest one
    const stand = queue.find((c) => (source.isStation(task) ? DIRS.some((dir) => reaches(source, c, dir, task)) : c.col === task.col && c.row === task.row));
    if (!stand) continue;
    if (isUrgent(task)) return { task, stand: { ...stand }, steps: steps.get(key(stand))!, ready: steps.get(key(stand)) === 0 };
    const distance = steps.get(key(stand))!;
    if (!best || distance < best.steps) best = { task, stand: { ...stand }, steps: distance, ready: distance === 0 };
  }
  return best;
}

/** Whether the neighbour of `c` in a direction is the station, with no wall between. */
function reaches(source: TaskSource, c: CellPos, dir: Dir, station: CellPos): boolean {
  const [dc, dr] = STEPS[dir];
  return c.col + dc === station.col && c.row + dr === station.row && !source.wallBetween(c, station);
}
