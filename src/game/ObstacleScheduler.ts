import {
  BIRD_CROSS_TIME,
  FIRST_OBSTACLE_DELAY,
  FRIEND_JOBS_MAX,
  FRIEND_JOBS_MIN,
  OBSTACLE_MAX_INTERVAL,
  OBSTACLE_MIN_INTERVAL,
  OBSTACLE_TYPES,
  OBSTACLE_WARNING_TIME,
  RAIN_DURATION,
  SUN_DURATION,
  WIND_DURATION_MAX,
  WIND_DURATION_MIN,
  type ObstacleOption,
  type ObstacleType,
} from '../config';
import type { Rng } from '../core/rng';
import type { FriendAnimal } from './animals';

export interface Obstacle {
  type: ObstacleType;
  /** Only for wind. */
  strength?: 'light' | 'strong';
  /** Seconds the effect lasts (rain, wind and sun; 0 for one-off hits and the friend's visit). */
  duration: number;
  /** Only for the friend: how many jobs they do, and a seed to pick a different animal for every yard from. */
  jobs?: number;
  look?: number;
  /** Only for the friend, from the dev API: the same animal for every yard. */
  animal?: FriendAnimal;
}

export type ObstaclePhase = 'warn' | 'start' | 'end';

export interface ObstacleEvent {
  phase: ObstaclePhase;
  obstacle: Obstacle;
}

/** Seconds from the warning during which covering the line helps against an obstacle (0: a cover is no use). */
export function threatTime(o: Obstacle, tempo: number): number {
  const warning = OBSTACLE_WARNING_TIME / tempo;
  if (o.type === 'bird') return warning + BIRD_CROSS_TIME;
  if (o.type === 'rain') return warning + o.duration;
  return 0;
}

/**
 * Seeded schedule of obstacles: a warning, then the effect, then (for lasting ones) its end.
 * One obstacle at a time; the next interval starts counting after the previous one ends.
 * All times are divided by the tempo. Only the obstacles switched on in `enabled` happen
 * (wind: strong and light separately); with none on, nothing happens.
 * `weights` (the season's) say how often each happens compared to the others; without them all are equally likely.
 */
export class ObstacleScheduler {
  private current: Obstacle | null = null;
  private phase: ObstaclePhase | 'idle' = 'idle';
  private left: number;

  /** Forced by the dev API: an effect still running that has to end first, and a warning to announce now. */
  private forcedEnd: Obstacle | null = null;
  private forcedWarn = false;
  /** Set while something bigger is going on: nothing new starts, what runs still finishes. */
  hold = false;

  private readonly types: ObstacleType[];
  private readonly windStrengths: ('light' | 'strong')[];
  private readonly weightOf: (option: ObstacleOption) => number;

  constructor(
    private readonly rng: Rng,
    private readonly tempo: number,
    enabled: Record<ObstacleOption, boolean>,
    weights?: Partial<Record<ObstacleOption, number>>,
  ) {
    this.weightOf = (option) => (enabled[option] ? (weights ? (weights[option] ?? 0) : 1) : 0);
    this.windStrengths = (['light', 'strong'] as const).filter((s) => this.weightOf(s === 'light' ? 'windLight' : 'windStrong') > 0);
    this.types = OBSTACLE_TYPES.filter((type) => this.typeWeight(type) > 0);
    this.left = this.types.length > 0 ? FIRST_OBSTACLE_DELAY / tempo : Infinity;
  }

  /** Nothing announced or going on. */
  get idle(): boolean {
    return this.phase === 'idle';
  }

  update(dt: number): ObstacleEvent[] {
    const events: ObstacleEvent[] = [];
    if (this.forcedEnd) events.push({ phase: 'end', obstacle: this.forcedEnd });
    if (this.forcedWarn) events.push({ phase: 'warn', obstacle: this.current! });
    this.forcedEnd = null;
    this.forcedWarn = false;
    if (this.hold && this.phase === 'idle') return events;
    this.left -= dt;
    while (this.left <= 0) {
      if (this.phase === 'idle') {
        this.current = this.next();
        this.phase = 'warn';
        this.left += OBSTACLE_WARNING_TIME / this.tempo;
      } else if (this.phase === 'warn') {
        this.phase = 'start';
        this.left += this.current!.duration;
      } else {
        if (this.current!.duration > 0) events.push({ phase: 'end', obstacle: this.current! });
        this.phase = 'idle';
        this.left += this.rng.range(OBSTACLE_MIN_INTERVAL, OBSTACLE_MAX_INTERVAL) / this.tempo;
        if (this.types.length === 0) this.left = Infinity; // only a forced event (dev API) gets here with everything off
        continue;
      }
      events.push({ phase: this.phase, obstacle: this.current! });
    }
    return events;
  }

  /**
   * Starts an event right away, whether it's switched on or not (dev API, for testing);
   * an effect still running ends first. Doesn't touch the seeded sequence of the normal schedule.
   */
  force(type: ObstacleType, options: Partial<Obstacle> = {}): void {
    if (this.phase === 'start' && this.current!.duration > 0) this.forcedEnd = this.current;
    const base = this.make(type, Math.random);
    this.current = { ...base, ...options };
    this.phase = 'warn';
    this.forcedWarn = true;
    this.left = OBSTACLE_WARNING_TIME / this.tempo;
  }

  private typeWeight(type: ObstacleType): number {
    return type === 'wind' ? this.weightOf('windLight') + this.weightOf('windStrong') : this.weightOf(type);
  }

  private next(): Obstacle {
    return this.make(this.weighted(this.types, (type) => this.typeWeight(type), this.rng.next()), () => this.rng.next());
  }

  /** The item at point `r` (0..1) of the weights laid end to end. */
  private weighted<T>(items: readonly T[], weight: (item: T) => number, r: number): T {
    let left = r * items.reduce((sum, item) => sum + weight(item), 0);
    return items.find((item) => (left -= weight(item)) < 0) ?? items[items.length - 1];
  }

  private make(type: ObstacleType, random: () => number): Obstacle {
    if (type === 'rain') return { type, duration: RAIN_DURATION / this.tempo };
    if (type === 'sun') return { type, duration: SUN_DURATION / this.tempo };
    if (type === 'wind') {
      return {
        type,
        strength: this.windStrengths.length > 0 ? this.weighted(this.windStrengths, (s) => this.weightOf(s === 'light' ? 'windLight' : 'windStrong'), random()) : 'light',
        duration: (WIND_DURATION_MIN + random() * (WIND_DURATION_MAX - WIND_DURATION_MIN)) / this.tempo,
      };
    }
    if (type === 'friend') {
      const jobs = FRIEND_JOBS_MIN + Math.floor(random() * (FRIEND_JOBS_MAX - FRIEND_JOBS_MIN + 1));
      return { type, duration: 0, jobs, look: Math.floor(random() * 4294967296) };
    }
    return { type, duration: 0 };
  }
}
