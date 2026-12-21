/**
 * Co-op balance simulation: two greedy bots (one prefers the house, one the garden) play CoopModel headless.
 * Run: npm run sim:coop  (prints the average team score per difficulty level)
 */
import {
  COOP_CABINET_CELL,
  COOP_COLS,
  COOP_GARDEN_COL,
  COOP_LAUNDRY_COL,
  COOP_READY_BASKET_CELL,
  COOP_ROOM_DOOR_ROW,
  COOP_ROWS,
  COOP_TABLE_CELL,
  COOP_WASHER_CAPACITY,
  COOP_WASHER_CELL,
  HELP_OPTIONS,
  MATCH_DURATIONS_MIN,
  OBSTACLE_OPTIONS,
  TEMPO_OPTIONS,
  type ObstacleOption,
} from '../src/config';
import { Rng } from '../src/core/rng';
import { coopWallBetween, CoopModel, isCoopStairs, isCoopStation, SILL_CELLS } from '../src/game/CoopModel';
import { ObstacleScheduler } from '../src/game/ObstacleScheduler';
import type { CellPos, Dir } from '../src/game/YardModel';

const DT = 1 / 30;
const RUNS = 30;
const ALL_ON = Object.fromEntries([...OBSTACLE_OPTIONS, ...HELP_OPTIONS].map((o) => [o, true])) as Record<ObstacleOption, boolean>;
const STEPS: [Dir, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
const key = (c: CellPos) => `${c.col},${c.row}`;
const inside = (c: CellPos) => c.col >= 0 && c.col < COOP_COLS && c.row >= 0 && c.row < COOP_ROWS;

interface Pace {
  name: string;
  step: number;
  act: number;
}
const PACES: Pace[] = [
  { name: 'casual', step: 0.35, act: 0.5 },
  { name: 'skilled', step: 0.2, act: 0.25 },
];

function paths(from: CellPos): Map<string, { dist: number; first: Dir | null }> {
  const out = new Map([[key(from), { dist: 0, first: null as Dir | null }]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift()!;
    const here = out.get(key(c))!;
    for (const [dir, dc, dr] of STEPS) {
      const n = { col: c.col + dc, row: c.row + dr };
      if (!inside(n) || isCoopStation(n.col, n.row) || isCoopStairs(n.col, n.row) || coopWallBetween(c, n) || out.has(key(n))) continue;
      out.set(key(n), { dist: here.dist + 1, first: here.first ?? dir });
      queue.push(n);
    }
  }
  return out;
}

/** Cells to stand in to use a station (next to it, no wall between). */
function standNext([col, row]: readonly [number, number]): CellPos[] {
  return STEPS.map(([, dc, dr]) => ({ col: col + dc, row: row + dr })).filter(
    (n) => inside(n) && !isCoopStation(n.col, n.row) && !isCoopStairs(n.col, n.row) && !coopWallBetween(n, { col, row }),
  );
}

const inGarden = (c: CellPos) => c.col >= COOP_GARDEN_COL;

/** Where a bot wants to stand next (a set of cells: any of them will do), or null to wait. */
function goals(m: CoopModel, i: number, garden: boolean): CellPos[] | null {
  const c = m.players[i].carrying;
  const sill = SILL_CELLS.map(([col, row]) => ({ col, row }));
  const mySill = sill.filter((s) => inGarden(s) === garden);
  if (c === 'detergent') return standNext(m.doses <= 0 ? COOP_WASHER_CELL : COOP_CABINET_CELL);
  if (c) {
    if (c.state === 'dirty') return m.washerState === 'open' ? standNext(COOP_WASHER_CELL) : [{ col: COOP_LAUNDRY_COL - 1, row: COOP_ROOM_DOOR_ROW }]; // put it down by the door and help
    if (c.state === 'dry') return inGarden(m.players[i].pos) && !m.sill ? mySill : standNext(COOP_TABLE_CELL);
    if (c.state === 'folded') return standNext(COOP_READY_BASKET_CELL);
    // wet: the house bot hands it through the window when it can
    if (!garden && !m.sill) return mySill;
    const free = m.line.slots.filter((s) => !s.item || s.item.state !== 'wet');
    return free.length ? free : null;
  }
  const tasks: CellPos[] = [];
  const houseTasks: CellPos[] = [];
  const gardenTasks: CellPos[] = [];
  if (m.washerState === 'done') houseTasks.push(...standNext(COOP_WASHER_CELL));
  if (m.doses <= 0 && !m.players.some((p) => p.carrying === 'detergent')) houseTasks.push(...standNext(COOP_CABINET_CELL));
  if (m.table?.state === 'folded') houseTasks.push(...standNext(COOP_TABLE_CELL));
  const loading = m.players.filter((p) => p.carrying && p.carrying !== 'detergent' && p.carrying.state === 'dirty').length;
  if (m.washerState === 'open' && m.washer.length + loading < COOP_WASHER_CAPACITY) houseTasks.push(...m.piles.map((p) => ({ col: p.col, row: p.row })));
  houseTasks.push(...m.piles.filter((p) => p.items.some((it) => it.state !== 'dirty')).map((p) => ({ col: p.col, row: p.row })));
  gardenTasks.push(...m.line.slots.filter((s) => s.item && s.item.state !== 'wet'));
  gardenTasks.push(...m.line.ground.map((g) => ({ col: g.col, row: g.row })));
  if (m.sill) {
    // take from the sill on the side where it's useful: wet clothes to the garden, the rest into the house
    const wantGarden = m.sill.state === 'wet';
    (wantGarden ? gardenTasks : houseTasks).push(...sill.filter((s) => inGarden(s) === wantGarden));
  }
  tasks.push(...(garden ? gardenTasks : houseTasks));
  if (tasks.length === 0) tasks.push(...(garden ? houseTasks : gardenTasks));
  return tasks.length ? tasks : null;
}

function play(tempo: number, minutes: number, seed: number, pace: Pace): number {
  const m = new CoopModel(new Rng(seed), new Rng(seed ^ 0x5bd1e995), tempo);
  const obstacles = new ObstacleScheduler(new Rng((seed ^ 0x5bd1e995) + 1), tempo, { ...ALL_ON, friend: false });
  const busy = [0, 0];
  for (let time = 0; time < minutes * 60; time += DT) {
    for (const { phase, obstacle } of obstacles.update(DT)) {
      if (phase === 'start') {
        if (obstacle.type === 'bird') m.line.birdHit(m.line.birdAim());
        if (obstacle.type === 'ball') m.line.ballHit();
        if (obstacle.type === 'rain') m.line.setRain(true);
        if (obstacle.type === 'wind') m.line.setWind(obstacle.strength!);
        if (obstacle.type === 'sun') m.line.setSun(true);
      }
      if (phase === 'end') {
        if (obstacle.type === 'rain') m.line.setRain(false);
        if (obstacle.type === 'wind') m.line.setWind('none');
        if (obstacle.type === 'sun') m.line.setSun(false);
      }
    }
    m.update(DT);
    m.takeEvents();
    for (let i = 0; i < 2; i++) {
      busy[i] -= DT;
      if (busy[i] > 0) continue;
      const g = goals(m, i, i === 1);
      if (!g) {
        busy[i] = 0.1;
        continue;
      }
      const pos = m.players[i].pos;
      if (g.some((c) => c.col === pos.col && c.row === pos.row)) {
        busy[i] = m.action(i) ? pace.act : 0.1;
        continue;
      }
      const reach = paths(pos);
      const best = g.map((c) => reach.get(key(c))).filter((r) => r !== undefined).sort((a, b) => a.dist - b.dist)[0];
      if (best?.first && m.move(i, best.first)) busy[i] = pace.step;
      else busy[i] = 0.1;
    }
  }
  return m.score;
}

for (const minutes of [MATCH_DURATIONS_MIN[0], MATCH_DURATIONS_MIN[2]]) {
  console.log(`Co-op match ${minutes} min, ${RUNS} seeds`);
  for (const pace of PACES) {
    for (const tempo of TEMPO_OPTIONS) {
      const scores = Array.from({ length: RUNS }, (_, k) => play(tempo, minutes, 1000 + k * 77, pace));
      const avg = scores.reduce((a, b) => a + b, 0) / RUNS;
      console.log(`${pace.name.padEnd(8)} tempo ${String(tempo).padEnd(4)} team score avg ${avg.toFixed(1).padStart(6)}  min ${Math.min(...scores)}  max ${Math.max(...scores)}`);
    }
  }
}
