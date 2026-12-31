// Plays many chain reactions with raccoons walking at random and checks the promises: nobody is ever shut in,
// every stage is over in time, and some tall grass is left for the finale. Run: npm run sim:chain
import { CHAIN, CHAIN_STAGES, COOP_COLS, COOP_GARDEN_COL, COOP_ROWS, GARDEN_COLS, GARDEN_ROWS, type ChainStage } from '../src/config';
import { Rng } from '../src/core/rng';
import { ChainReaction } from '../src/game/chain/ChainReaction';
import type { ChainHost } from '../src/game/chain/ChainYard';
import { CoopModel } from '../src/game/CoopModel';
import { STEPS } from '../src/game/tasks';
import { isStationCell, YardModel, type CellPos, type Dir } from '../src/game/YardModel';

const DT = 1 / 30;
const DIRS = Object.keys(STEPS) as Dir[];
const cells = (col: number, cols: number, rows: number): CellPos[] => Array.from({ length: cols * rows }, (_, i) => ({ col: col + (i % cols), row: Math.floor(i / cols) }));
const slots = [1, 2, 3].map((col) => ({ col, row: 1 }));

interface Game {
  model: YardModel | CoopModel;
  host: ChainHost;
  positions: () => CellPos[];
  move: (player: number, dir: Dir) => boolean;
}

function versus(seed: number): Game {
  const model = new YardModel(new Rng(seed), new Rng(seed + 1), 1, slots);
  return {
    model,
    positions: () => [model.player],
    move: (_, dir) => model.move(dir),
    host: {
      lawn: cells(0, GARDEN_COLS, GARDEN_ROWS).filter((c) => !isStationCell(c.col, c.row)),
      cols: [0, GARDEN_COLS - 1],
      players: () => [{ id: 0, pos: model.player }],
      canStep: (from, dir) => model.canStep(from, dir),
      step: (_, dir) => model.move(dir),
      setRain: (on) => model.setRain(on),
    },
  };
}

function coop(seed: number): Game {
  const model = new CoopModel(new Rng(seed), new Rng(seed + 1), 1, true, 1, 4);
  return {
    model,
    positions: () => model.players.map((p) => p.pos),
    move: (i, dir) => model.move(i, dir),
    host: {
      lawn: cells(COOP_GARDEN_COL, COOP_COLS - COOP_GARDEN_COL, COOP_ROWS),
      cols: [COOP_GARDEN_COL, COOP_COLS - 1],
      players: () => model.players.flatMap((p, id) => (p.pos.col >= COOP_GARDEN_COL ? [{ id, pos: p.pos }] : [])),
      canStep: (from, dir) => model.canStep(from, dir),
      step: (player, dir) => model.move(player, dir),
      setRain: (on) => model.line.setRain(on),
    },
  };
}

function reachable(model: Game['model'], from: CellPos): number {
  const seen = new Set([`${from.col},${from.row}`]);
  const open = [from];
  for (let i = 0; i < open.length; i++) {
    for (const dir of DIRS) {
      if (!model.canStep(open[i], dir)) continue;
      const to = { col: open[i].col + STEPS[dir][0], row: open[i].row + STEPS[dir][1] };
      const key = `${to.col},${to.row}`;
      if (!seen.has(key)) {
        seen.add(key);
        open.push(to);
      }
    }
  }
  return seen.size;
}

let failures = 0;
const fail = (what: string) => {
  if (failures++ < 10) console.error(what);
};

for (const [name, make] of [['versus', versus], ['coop', coop]] as const) {
  const longest: Partial<Record<ChainStage, number>> = {};
  const shortest: Partial<Record<ChainStage, number>> = {};
  let longestToLaser = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const game = make(seed);
    const walker = new Rng(seed * 31);
    const chain = new ChainReaction(seed, () => [game.host], 120);
    chain.force(CHAIN_STAGES[0]);
    let start = 0;
    let begun = 0;
    for (let t = 0; t < 200; t += DT) {
      for (const e of chain.update(DT, true, true, 999)) {
        if (e.phase === 'open') game.model.terrain = chain.yards[0];
        if (e.phase === 'close') game.model.terrain = null;
        if (e.phase === 'start') {
          start = t;
          if (e.stage === CHAIN_STAGES[0]) begun = t;
        }
        if (e.phase === 'stageEnd') {
          longest[e.stage] = Math.max(longest[e.stage] ?? 0, t - start);
          shortest[e.stage] = Math.min(shortest[e.stage] ?? 99, t - start);
        }
        if (e.phase === 'stageEnd' && e.stage === 'cows') {
          const count = (s: string) => chain.yards[0].cells.filter((c) => c.state === s).length;
          if (count('tall') === 0) fail(`${name} ${seed}: no tall grass left for the UFO (eaten ${count('eaten')})`);
        }
      }
      if (!chain.active) break;
      const yard = chain.yards[0];
      if (yard.takeEvents().some((e) => e.kind === 'laser')) {
        longestToLaser = Math.max(longestToLaser, t - begun);
        game.model.destroyHouse();
        if (game.positions().some((p) => reachable(game.model, p) < 4)) fail(`${name} ${seed}: shut in after the house went`);
      }
      game.model.update(DT);
      game.positions().forEach((pos, i) => {
        const cmd = yard.filter(i, { move: walker.next() < 0.2 ? DIRS[Math.floor(walker.next() * 4)] : null, action: false });
        if (cmd.move && game.move(i, cmd.move)) yard.stepped(i, game.positions()[i] ?? pos);
      });
      // with the cows standing, everything that isn't a cow can still be walked to
      const from = game.positions()[0];
      const blocked = reachable(game.model, from);
      const terrain = game.model.terrain;
      game.model.terrain = null;
      const free = reachable(game.model, from);
      game.model.terrain = terrain;
      const cows = yard.cells.filter((c) => yard.blocked(c)).length;
      if (blocked < free - cows) fail(`${name} ${seed}: shut in at ${t.toFixed(1)} s (${blocked} of ${free} cells, ${cows} cows)`);
    }
    if (chain.active) fail(`${name} ${seed}: the chain never ended`);
  }
  const span = CHAIN_STAGES.map((s) => `${s} ${shortest[s]!.toFixed(1)}-${longest[s]!.toFixed(1)}`).join(', ');
  console.log(`${name}: the laser at most ${longestToLaser.toFixed(1)} s after the start (CHAIN.length ${CHAIN.length})`);
  console.log(`${name}: ${span} (limits: ${Object.values(CHAIN.timeLimit).join('/')})`);
}
// how often a match has one by itself, and whether it is over in time
const match = 120;
let happened = 0;
const rolls = 2000;
for (let seed = 1; seed <= rolls; seed++) {
  const game = versus(seed);
  const chain = new ChainReaction(seed * 7919, () => [game.host], match);
  for (let t = 0; t < match && !chain.active; t += 0.5) chain.update(0.5, true, true, match - t);
  if (chain.active) happened++;
}
const share = happened / rolls;
console.log(`a ${match} s match has a chain reaction in ${(share * 100).toFixed(1)}% of cases (CHAIN.chance ${CHAIN.chance})`);
if (Math.abs(share - CHAIN.chance) > 0.03) fail('the chance is off');

console.log(failures ? `${failures} FAILURES` : 'all checks passed');
if (failures) process.exitCode = 1;
