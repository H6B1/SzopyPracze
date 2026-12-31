/**
 * Balance simulation: a greedy bot plays YardModel (with obstacles) headless.
 * Run: npm run sim  (prints average score and activity per difficulty level)
 */
import {
  BUS_ARRIVE_TIME,
  CLEAN_BASKET_CELL,
  COVER_CELL,
  DIRTY_BASKET_CELL,
  DRY_CRATE_CELL,
  GARDEN_COLS,
  GARDEN_ROWS,
  HELP_OPTIONS,
  KIDS_PLAY_TIME,
  OBSTACLE_OPTIONS,
  type ObstacleOption,
  MATCH_DURATIONS_MIN,
  TEMPO_OPTIONS,
  WIRE_ROW,
} from '../src/config';
import { Rng } from '../src/core/rng';
import { ObstacleScheduler, threatTime } from '../src/game/ObstacleScheduler';
import { isUrgent, nextTask } from '../src/game/tasks';
import { Traffic } from '../src/game/Traffic';
import { isStationCell, YardModel, type CellPos, type Dir } from '../src/game/YardModel';
import { lineSlotCols } from '../src/scene/gardenGrid';

const DT = 1 / 30;
const ALL_ON = Object.fromEntries([...OBSTACLE_OPTIONS, ...HELP_OPTIONS].map((o) => [o, true])) as Record<ObstacleOption, boolean>;
const RUNS = 40;
// s from the warning until the kids stand on the sidewalk, and until they kick (see effects/SchoolBus)
const KIDS_OUT = BUS_ARRIVE_TIME + 1.6;
const KIDS_KICK = KIDS_OUT + KIDS_PLAY_TIME + 0.3;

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
const key = (c: CellPos) => `${c.col},${c.row}`;
const STEPS: [Dir, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
const inside = (c: CellPos) => c.col >= 0 && c.col < GARDEN_COLS && c.row >= 0 && c.row < GARDEN_ROWS;

/** Walking distance and first step from the player to every reachable cell (stations block the way). */
function paths(m: YardModel, from: CellPos): Map<string, { dist: number; first: Dir | null }> {
  const out = new Map([[key(from), { dist: 0, first: null as Dir | null }]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift()!;
    const here = out.get(key(c))!;
    for (const [dir, dc, dr] of STEPS) {
      const n = { col: c.col + dc, row: c.row + dr };
      if (!m.canStep(c, dir) || out.has(key(n))) continue;
      out.set(key(n), { dist: here.dist + 1, first: here.first ?? dir });
      queue.push(n);
    }
  }
  return out;
}

/** Cells to stand in to use a target: next to a station, or the cell itself. */
function standCells(t: CellPos): CellPos[] {
  if (!isStationCell(t.col, t.row)) return [t];
  return STEPS.map(([, dc, dr]) => ({ col: t.col + dc, row: t.row + dr })).filter((n) => inside(n) && !isStationCell(n.col, n.row));
}

/** Where the bot wants to go next (a station, slot or ground cell), or null to wait. */
function chooseTarget(m: YardModel, reach: Map<string, { dist: number }>): CellPos | null {
  const distTo = (t: CellPos) => Math.min(...standCells(t).map((c) => reach.get(key(c))?.dist ?? Infinity));
  const nearest = (cells: CellPos[]) => cells.sort((a, b) => distTo(a) - distTo(b))[0] ?? null;
  const urgent = m.tasks().find(isUrgent);
  if (urgent) return urgent;
  if (m.line.needsUncover && !m.carrying) return cell(COVER_CELL);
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

interface Result {
  score: number;
  delivered: number;
  lostToObstacles: number;
  idle: number; // share of the match spent waiting with nothing useful to do
}

function play(tempo: number, minutes: number, seed: number, pace: Pace, useCover: boolean): Result {
  const slots = lineSlotCols().map((col) => ({ col, row: WIRE_ROW }));
  const m = new YardModel(new Rng(seed), new Rng(seed ^ 0x5bd1e995), tempo, slots);
  const obstacles = new ObstacleScheduler(new Rng((seed ^ 0x5bd1e995) + 1), tempo, ALL_ON);
  const traffic = new Traffic(new Rng((seed ^ 0x5bd1e995) + 3), { far: ['carTeal'], near: ['carTeal'] });
  let busy = 0;
  let kids = -1; // s since the kids with the ball were announced
  let delivered = 0;
  let lost = 0;
  let idle = 0;
  for (let time = 0; time < minutes * 60; time += DT) {
    for (const { phase, obstacle } of obstacles.update(DT)) {
      if (phase === 'warn' && useCover) m.line.threaten(threatTime(obstacle, tempo));
      if (phase === 'warn' && obstacle.type === 'ball') {
        kids = 0;
        m.gate.kids = useCover;
      }
      if (phase === 'start') {
        if (obstacle.type === 'bird') {
          if (m.birdHit(m.birdAim())) lost++;
        }
        if (obstacle.type === 'rain') m.setRain(true);
        if (obstacle.type === 'wind') m.setWind(obstacle.strength!);
        if (obstacle.type === 'sun') m.setSun(true);
      }
      if (phase === 'end') {
        if (obstacle.type === 'rain') m.setRain(false);
        if (obstacle.type === 'wind') m.setWind('none');
        if (obstacle.type === 'sun') m.setSun(false);
      }
    }
    if (kids >= 0) {
      kids += DT;
      if (kids >= KIDS_OUT && m.gate.isOutside(m.player)) {
        m.scareKids();
        kids = -1;
      } else if (kids >= KIDS_KICK) {
        m.gate.kids = false;
        lost += m.ballHit() !== null ? 1 : 0;
        kids = -1;
      }
    }
    // cars in the lane next to the sidewalk splash through rain puddles (timing approximated: instantly)
    for (const car of traffic.update(DT)) if (car.lane === 'far') lost += m.splashByCar().length;
    const groundBefore = m.ground.length;
    m.update(DT);
    lost += Math.max(0, m.ground.length - groundBefore);

    busy -= DT;
    if (busy > 0) continue;
    const reach = paths(m, m.player);
    const target = chooseTarget(m, reach);
    if (!target) continue;
    const goals = standCells(target);
    if (goals.some((g) => g.col === m.player.col && g.row === m.player.row)) {
      const e = nextTask(m, 0)?.ready ? m.action() : null; // waiting: an early press would take wet clothes down
      if (e?.kind === 'deliver') delivered++;
      if (!e) idle += 0.1;
      busy = e ? pace.act : 0.1;
    } else {
      const best = goals.map((g) => reach.get(key(g))).filter((r) => r !== undefined).sort((a, b) => a.dist - b.dist)[0];
      if (!best?.first) continue;
      m.move(best.first);
      busy = pace.step;
    }
  }
  return { score: m.score, delivered, lostToObstacles: lost, idle: idle / (minutes * 60) };
}

const minutes = MATCH_DURATIONS_MIN[0];
console.log(`Match ${minutes} min, ${RUNS} seeds, garden ${GARDEN_COLS} cols, line slots at cols ${lineSlotCols().join(',')}`);
for (const pace of PACES) {
  for (const tempo of TEMPO_OPTIONS) for (const useCover of [false, true]) {
    const rs = Array.from({ length: RUNS }, (_, i) => play(tempo, minutes, 1000 + i * 31, pace, useCover));
    const avg = (f: (r: Result) => number) => (rs.reduce((s, r) => s + f(r), 0) / rs.length).toFixed(1);
    const scores = rs.map((r) => r.score).sort((a, b) => a - b);
    console.log(
      `${pace.name.padEnd(8)} tempo ${String(tempo).padEnd(4)} ${useCover ? 'defends ' : 'no defence'} score avg ${avg((r) => r.score).padStart(6)}` +
        `  min ${String(scores[0]).padStart(4)} max ${String(scores[scores.length - 1]).padStart(4)}` +
        `  delivered ${avg((r) => r.delivered)}  hit by obstacles ${avg((r) => r.lostToObstacles)}  idle ${avg((r) => r.idle * 100)}%`,
    );
  }
}
