import { TRAFFIC_INTERVAL_MAX, TRAFFIC_INTERVAL_MIN } from '../config';
import type { Rng } from '../core/rng';

/** `far`: the lane next to the sidewalk, driving right; `near`: the lane closer to the viewer, driving left. */
export type Lane = 'far' | 'near';

export interface TrafficCar {
  lane: Lane;
  /** Index of the car's paint color. */
  variant: number;
}

const LANES: Lane[] = ['far', 'near'];

/**
 * Seeded street traffic: each lane gets a car every few seconds.
 * While `paused` (e.g. the school bus stands in the street) cars are skipped,
 * but the random sequence advances the same way, so it stays deterministic.
 */
export class Traffic {
  paused = false;
  private readonly left: Record<Lane, number>;

  constructor(
    private readonly rng: Rng,
    private readonly variants: number,
  ) {
    this.left = { far: rng.range(0.5, 3), near: rng.range(1.5, 5) };
  }

  update(dt: number): TrafficCar[] {
    const cars: TrafficCar[] = [];
    for (const lane of LANES) {
      this.left[lane] -= dt;
      while (this.left[lane] <= 0) {
        this.left[lane] += this.rng.range(TRAFFIC_INTERVAL_MIN, TRAFFIC_INTERVAL_MAX);
        const variant = Math.floor(this.rng.next() * this.variants);
        if (!this.paused) cars.push({ lane, variant });
      }
    }
    return cars;
  }
}
