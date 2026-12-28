/**
 * Co-op balance simulation: two greedy bots (one prefers the house, one the garden) play CoopModel headless.
 * Run: npm run sim:coop  (prints the average team score per difficulty level)
 */
import {
  COOP_COLS,
  COOP_GARDEN_COL,
  COOP_LAUNDRY_COL,
  COOP_ROOM_DOOR_ROW,
  COOP_ROWS,
  HELP_OPTIONS,
  MATCH_DURATIONS_MIN,
  OBSTACLE_OPTIONS,
  TEMPO_OPTIONS,
  type ObstacleOption,
} from '../src/config';
import { Rng } from '../src/core/rng';
import { coopWallBetween, CoopModel, isCoopStairs, isCoopStation } from '../src/game/CoopModel';
import { ObstacleScheduler, threatTime } from '../src/game/ObstacleScheduler';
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
  { name: 'child', step: 1, act: 1.5 },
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

/** Where a bot wants to stand next: the model's targets (next to them for stations); the two split house and garden. */
function goals(m: CoopModel, i: number): CellPos[] | null {
  const garden = i === 1;
  const all = m.tasks(i);
  const urgent = all.find((c) => c.kind === 'cover' || c.kind === 'uncover');
  if (urgent) return [urgent];
  const mine = all.filter((c) => c.col >= COOP_GARDEN_COL === garden);
  const chosen = mine.length && m.players[i].carrying.length === 0 ? mine : all;
  const cells = chosen.flatMap((c) => (isCoopStation(c.col, c.row) ? standNext([c.col, c.row]) : [c]));
  if (cells.length) return cells;
  // a dirty thing with the washer busy: put it down by the door
  return m.players[i].carrying[0]?.state === 'dirty' ? [{ col: COOP_LAUNDRY_COL - 1, row: COOP_ROOM_DOOR_ROW }] : null;
}

function play(tempo: number, minutes: number, seed: number, pace: Pace, hazards: Record<ObstacleOption, boolean>): number {
  const m = new CoopModel(new Rng(seed), new Rng(seed ^ 0x5bd1e995), tempo);
  const obstacles = new ObstacleScheduler(new Rng((seed ^ 0x5bd1e995) + 1), tempo, hazards);
  const busy = [0, 0];
  for (let time = 0; time < minutes * 60; time += DT) {
    for (const { phase, obstacle } of obstacles.update(DT)) {
      if (phase === 'warn') m.line.threaten(threatTime(obstacle, tempo));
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
      const g = goals(m, i);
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

// the game's default (hazards off) and everything switched on
const HELPS_ONLY = Object.fromEntries(Object.keys(ALL_ON).map((o) => [o, (HELP_OPTIONS as readonly string[]).includes(o) && o !== 'friend'])) as Record<ObstacleOption, boolean>;
for (const [label, hazards] of [['default', HELPS_ONLY], ['all hazards', { ...ALL_ON, friend: false }]] as const) {
  for (const minutes of [MATCH_DURATIONS_MIN[0], MATCH_DURATIONS_MIN[2]]) {
    console.log(`Co-op match ${minutes} min, ${label}, ${RUNS} seeds`);
    for (const pace of PACES) {
      for (const tempo of TEMPO_OPTIONS) {
        const scores = Array.from({ length: RUNS }, (_, k) => play(tempo, minutes, 1000 + k * 77, pace, hazards));
        const avg = scores.reduce((a, b) => a + b, 0) / RUNS;
        console.log(`${pace.name.padEnd(8)} tempo ${String(tempo).padEnd(4)} team score avg ${avg.toFixed(1).padStart(6)}  min ${Math.min(...scores)}  max ${Math.max(...scores)}`);
      }
    }
  }
}
