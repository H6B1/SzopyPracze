import { CHAIN, CHAIN_STAGES, type ChainStage } from '../../config';
import { Rng } from '../../core/rng';
import { ChainYard, type ChainHost } from './ChainYard';

export type ChainEvent = { phase: 'warn' | 'start' | 'stageEnd'; stage: ChainStage } | { phase: 'open' | 'close' };

/**
 * Runs the chain reaction in all the yards at once: when it starts, the announcement before each stage, the time
 * limit of each stage, and the pause until the next chain (which only counts after one is over).
 */
export class ChainReaction {
  /** One per yard while a chain runs, otherwise empty. */
  yards: ChainYard[] = [];
  stage: ChainStage | null = null;
  private phase: 'idle' | 'warn' | 'play' = 'idle';
  private left: number;
  private time = 0;
  private runs = 0;
  private forced: ChainStage | null = null;

  constructor(
    private readonly seed: number,
    private readonly hosts: () => ChainHost[],
  ) {
    this.left = this.between(new Rng(seed), CHAIN.firstDelay);
  }

  /** A chain is running. */
  get active(): boolean {
    return this.phase !== 'idle';
  }

  /** It's time, or nearly: nothing else should start now. */
  get due(): boolean {
    return this.active || this.left <= 0;
  }

  /** `enabled`: the DLC is on; `clear`: nothing else is going on. `timeLeft`: s of the match. */
  update(dt: number, enabled: boolean, clear: boolean, timeLeft: number): ChainEvent[] {
    const events: ChainEvent[] = [];
    if (this.forced) {
      const stage = this.forced;
      this.forced = null;
      if (this.active) this.close(events);
      this.open(stage, events);
      return events;
    }
    if (!enabled) {
      if (this.active) this.close(events);
      return events;
    }
    if (this.phase === 'idle') {
      this.left -= dt;
      if (this.left <= 0 && clear && timeLeft >= CHAIN.minTimeLeft) this.open(CHAIN_STAGES[0], events);
      return events;
    }
    this.time += dt;
    this.yards.forEach((y) => y.update(dt));
    const stage = this.stage!;
    if (this.phase === 'warn') {
      if (this.time < CHAIN.warning) return events;
      this.phase = 'play';
      this.time = 0;
      this.yards.forEach((y) => y.begin(stage));
      events.push({ phase: 'start', stage });
      return events;
    }
    const reached = this.yards.every((y) => y.done) && (this.time >= CHAIN.minTime || stage === 'ufo');
    if (!reached && this.time < CHAIN.timeLimit[stage]) return events;
    this.yards.forEach((y) => y.finish());
    events.push({ phase: 'stageEnd', stage });
    const next = CHAIN_STAGES[CHAIN_STAGES.indexOf(stage) + 1];
    if (next) this.warn(next, events);
    else this.close(events);
    return events;
  }

  /** Starts a chain from a stage right away (the test button). */
  force(stage: ChainStage): void {
    this.forced = stage;
  }

  private open(stage: ChainStage, events: ChainEvent[]): void {
    const seed = (this.seed + 7919 * ++this.runs) >>> 0;
    this.yards = this.hosts().map((host) => new ChainYard(host, new Rng(seed)));
    events.push({ phase: 'open' });
    // jumping in: the lawn as the earlier stages would have left it
    for (const earlier of CHAIN_STAGES.slice(0, CHAIN_STAGES.indexOf(stage))) this.yards.forEach((y) => y.apply(earlier));
    if (stage === 'ufo') this.yards.forEach((y) => y.bringCows());
    this.warn(stage, events);
  }

  private warn(stage: ChainStage, events: ChainEvent[]): void {
    this.stage = stage;
    this.phase = 'warn';
    this.time = 0;
    events.push({ phase: 'warn', stage });
  }

  private close(events: ChainEvent[]): void {
    this.yards.forEach((y) => y.finish());
    this.yards = [];
    this.stage = null;
    this.phase = 'idle';
    this.left = this.between(new Rng((this.seed + this.runs) >>> 0), CHAIN.interval);
    events.push({ phase: 'close' });
  }

  private between(rng: Rng, [min, max]: readonly [number, number]): number {
    return rng.range(min, max);
  }
}
