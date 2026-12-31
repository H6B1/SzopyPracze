import { TRAFFIC_INTERVAL_MAX, TRAFFIC_INTERVAL_MIN } from '../config';
import type { Rng } from '../core/rng';
import type { Vehicle } from './vehicles';

/** `far`: the lane next to the sidewalk, driving right; `near`: the lane closer to the viewer, driving left. */
export type Lane = 'far' | 'near';

export interface TrafficCar {
  lane: Lane;
  vehicle: Vehicle;
}

const LANES: Lane[] = ['far', 'near'];

/**
 * Seeded street traffic: each lane gets a car every few seconds.
 * While `paused` (e.g. the school bus stands in the street) cars are skipped,
 * but the random sequence advances the same way, so it stays deterministic.
 */
export class Traffic {
  paused = false;
  /** No cars in the lane by the sidewalk for a while: the snow plough drives there. */
  farClosed = false;
  private readonly left: Record<Lane, number>;

  constructor(
    private readonly rng: Rng,
    /** What drives in each lane; repeated ones come by more often. */
    private readonly vehicles: Record<Lane, readonly Vehicle[]>,
  ) {
    this.left = { far: rng.range(0.5, 3), near: rng.range(1.5, 5) };
  }

  update(dt: number): TrafficCar[] {
    const cars: TrafficCar[] = [];
    for (const lane of LANES) {
      this.left[lane] -= dt;
      while (this.left[lane] <= 0) {
        this.left[lane] += this.rng.range(TRAFFIC_INTERVAL_MIN, TRAFFIC_INTERVAL_MAX);
        const vehicle = this.rng.pick(this.vehicles[lane]);
        if (!this.paused && !(lane === 'far' && this.farClosed)) cars.push({ lane, vehicle });
      }
    }
    return cars;
  }
}
