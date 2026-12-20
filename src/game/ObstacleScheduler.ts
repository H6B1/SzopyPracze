import {
  FIRST_OBSTACLE_DELAY,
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

export interface Obstacle {
  type: ObstacleType;
  /** Only for wind. */
  strength?: 'light' | 'strong';
  /** Seconds the effect lasts (rain and wind; 0 for one-off hits). */
  duration: number;
}

export type ObstaclePhase = 'warn' | 'start' | 'end';

export interface ObstacleEvent {
  phase: ObstaclePhase;
  obstacle: Obstacle;
}

/**
 * Seeded schedule of obstacles: a warning, then the effect, then (for lasting ones) its end.
 * One obstacle at a time; the next interval starts counting after the previous one ends.
 * All times are divided by the tempo. Only the obstacles switched on in `enabled` happen
 * (wind: strong and light separately); with none on, nothing happens.
 */
export class ObstacleScheduler {
  private current: Obstacle | null = null;
  private phase: ObstaclePhase | 'idle' = 'idle';
  private left: number;

  private readonly types: ObstacleType[];
  private readonly windStrengths: ('light' | 'strong')[];

  constructor(
    private readonly rng: Rng,
    private readonly tempo: number,
    enabled: Record<ObstacleOption, boolean>,
  ) {
    this.windStrengths = [...(enabled.windLight ? ['light' as const] : []), ...(enabled.windStrong ? ['strong' as const] : [])];
    this.types = OBSTACLE_TYPES.filter((type) => (type === 'wind' ? this.windStrengths.length > 0 : enabled[type]));
    this.left = this.types.length > 0 ? FIRST_OBSTACLE_DELAY / tempo : Infinity;
  }

  update(dt: number): ObstacleEvent[] {
    const events: ObstacleEvent[] = [];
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
        continue;
      }
      events.push({ phase: this.phase, obstacle: this.current! });
    }
    return events;
  }

  private next(): Obstacle {
    const type = this.rng.pick(this.types);
    if (type === 'rain') return { type, duration: RAIN_DURATION / this.tempo };
    if (type === 'sun') return { type, duration: SUN_DURATION / this.tempo };
    if (type === 'wind') {
      return {
        type,
        strength: this.rng.pick(this.windStrengths),
        duration: this.rng.range(WIND_DURATION_MIN, WIND_DURATION_MAX) / this.tempo,
      };
    }
    return { type, duration: 0 };
  }
}
