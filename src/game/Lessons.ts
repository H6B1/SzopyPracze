import { WAIT_HINT_TIME } from '../config';

/**
 * The tutorial: every instruction in words is shown until the player has done that thing once, then never again.
 * Lives through "Play again"; a new match from the menu starts it over, or goes without it.
 */
export class Lessons {
  private readonly learned = new Set<string>();
  private readonly waited = new Map<string, number>();

  wants(player: number, what: string): boolean {
    return !this.learned.has(`${player}|${what}`);
  }

  learn(player: number, what: string): void {
    this.learned.add(`${player}|${what}`);
  }

  /** Why there is nothing to do yet: shown for a few seconds, all in all. */
  wait(player: number, what: string, dt: number): void {
    const key = `${player}|${what}`;
    const time = (this.waited.get(key) ?? 0) + dt;
    this.waited.set(key, time);
    if (time >= WAIT_HINT_TIME) this.learned.add(key);
  }

  /** Something explained to everybody at once: true only the first time. */
  first(what: string): boolean {
    if (!this.wants(-1, what)) return false;
    this.learn(-1, what);
    return true;
  }
}
