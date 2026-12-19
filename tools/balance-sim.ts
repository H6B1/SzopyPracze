/**
 * Balance simulation: a greedy bot plays YardModel (with obstacles) headless.
 * Run: npm run sim  (prints average score and activity per difficulty level)
 */
import {
  CLEAN_BASKET_CELL,
  DIRTY_BASKET_CELL,
  DRY_CRATE_CELL,
  GARDEN_COLS,
  MATCH_DURATIONS_MIN,
  TEMPO_OPTIONS,
  WIRE_ROW,
} from '../src/config';
import { Rng } from '../src/core/rng';
import { ObstacleScheduler } from '../src/game/ObstacleScheduler';
import { Traffic } from '../src/game/Traffic';
import { YardModel, type CellPos, type Dir } from '../src/game/YardModel';
import { lineSlotCols } from '../src/scene/gardenGrid';

const DT = 1 / 30;
const RUNS = 40;

/** Human-like pacing of the bot. */
interface Pace {
  name: string;
  step: number; // s per grid step
  act: number; // s per action (pressing the button, reacting)
}
const PACES: Pace[] = [
  { name: 'casual', step: 0.35, act: 0.5 },
  { name: 'skilled', step: 0.2, act: 0.25 },
];

const cell = ([col, row]: readonly [number, number]): CellPos => ({ col, row });
const dist = (a: CellPos, b: CellPos) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

/** Where the bot wants to stand next, or null to wait. */
function chooseTarget(m: YardModel): CellPos | null {
  const p = m.player;
  const nearest = (cells: CellPos[]) => cells.sort((a, b) => dist(p, a) - dist(p, b))[0] ?? null;
  const c = m.carrying;
  if (c) {
    if (c.state === 'dry') return cell(DRY_CRATE_CELL);
    if (c.state === 'dirty') return cell(DIRTY_BASKET_CELL);
    const free = m.slots.filter((s) => !s.item);
    return nearest(free.length > 0 ? free : m.slots.filter((s) => s.item?.state !== 'wet'));
  }
  const ground = m.ground.map((g) => ({ col: g.col, row: g.row }));
  const ready = m.slots.filter((s) => s.item && s.item.state !== 'wet');
  const options = [...ground, ...ready];
  if (m.cleanBasket.length > 0 && m.slots.some((s) => !s.item)) options.push(cell(CLEAN_BASKET_CELL));
  const t = nearest(options);
  if (t) return t;
  // idle: wait next to the line slot that dries first, or by the clean basket
  const wet = m.slots.filter((s) => s.item).sort((a, b) => a.dryLeft - b.dryLeft)[0];
  return wet ? { col: wet.col, row: wet.row } : cell(CLEAN_BASKET_CELL);
}

function stepToward(m: YardModel, t: CellPos): Dir {
  const p = m.player;
  if (p.row !== t.row) {
    // can't cross the line's row anywhere: all cells are walkable, so just go straight
    return t.row < p.row ? 'up' : 'down';
  }
  return t.col < p.col ? 'left' : 'right';
}

interface Result {
  score: number;
  delivered: number;
  lostToObstacles: number;
  idle: number; // share of the match spent waiting with nothing useful to do
}

function play(tempo: number, minutes: number, seed: number, pace: Pace): Result {
  const slots = lineSlotCols().map((col) => ({ col, row: WIRE_ROW }));
  const m = new YardModel(new Rng(seed), new Rng(seed ^ 0x5bd1e995), tempo, slots);
  const obstacles = new ObstacleScheduler(new Rng((seed ^ 0x5bd1e995) + 1), tempo);
  const traffic = new Traffic(new Rng((seed ^ 0x5bd1e995) + 3), 1);
  let busy = 0;
  let delivered = 0;
  let lost = 0;
  let idle = 0;
  for (let time = 0; time < minutes * 60; time += DT) {
    for (const { phase, obstacle } of obstacles.update(DT)) {
      if (phase === 'start') {
        if (obstacle.type === 'bird') {
          const slot = m.birdAim();
          if (slot !== null && m.birdHit(slot)) lost++;
        }
        if (obstacle.type === 'ball') lost += m.ballHit() !== null ? 1 : 0;
        if (obstacle.type === 'rain') m.setRain(true);
        if (obstacle.type === 'wind') m.setWind(obstacle.strength!);
      }
      if (phase === 'end') {
        if (obstacle.type === 'rain') m.setRain(false);
        if (obstacle.type === 'wind') m.setWind('none');
      }
    }
    // cars in the lane next to the sidewalk splash through rain puddles (timing approximated: instantly)
    for (const car of traffic.update(DT)) if (car.lane === 'far') lost += m.splashByCar().length;
    const groundBefore = m.ground.length;
    m.update(DT);
    lost += Math.max(0, m.ground.length - groundBefore);

    busy -= DT;
    if (busy > 0) continue;
    const target = chooseTarget(m);
    if (!target) continue;
    if (dist(m.player, target) === 0) {
      const e = m.action();
      if (e?.kind === 'deliver') delivered++;
      if (!e) idle += 0.1;
      busy = e ? pace.act : 0.1;
    } else {
      m.move(stepToward(m, target));
      busy = pace.step;
    }
  }
  return { score: m.score, delivered, lostToObstacles: lost, idle: idle / (minutes * 60) };
}

const minutes = MATCH_DURATIONS_MIN[0];
console.log(`Match ${minutes} min, ${RUNS} seeds, garden ${GARDEN_COLS} cols, line slots at cols ${lineSlotCols().join(',')}`);
for (const pace of PACES) {
  for (const tempo of TEMPO_OPTIONS) {
    const rs = Array.from({ length: RUNS }, (_, i) => play(tempo, minutes, 1000 + i * 31, pace));
    const avg = (f: (r: Result) => number) => (rs.reduce((s, r) => s + f(r), 0) / rs.length).toFixed(1);
    const scores = rs.map((r) => r.score).sort((a, b) => a - b);
    console.log(
      `${pace.name.padEnd(8)} tempo ${String(tempo).padEnd(4)} score avg ${avg((r) => r.score).padStart(6)}` +
        `  min ${String(scores[0]).padStart(4)} max ${String(scores[scores.length - 1]).padStart(4)}` +
        `  delivered ${avg((r) => r.delivered)}  hit by obstacles ${avg((r) => r.lostToObstacles)}  idle ${avg((r) => r.idle * 100)}%`,
    );
  }
}
