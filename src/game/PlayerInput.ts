import { MOVE_REPEAT } from '../config';
import type { Dir } from './YardModel';

export const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

export interface PlayerCommands {
  move: Dir | null;
  action: boolean;
}

/**
 * Shared behaviour of all control schemes: a step on press, then repeated steps while held;
 * the action fires once per press. The most recently pressed direction wins.
 * Subclasses report presses and tell whether a direction is still held.
 */
export abstract class PlayerInput {
  private held: Dir | null = null;
  private repeatLeft = 0;
  private actionQueued = false;
  private moveQueued: Dir | null = null;

  protected abstract isHeld(dir: Dir): boolean;
  abstract destroy(): void;

  /** Tells that the action would do something useful now (the touch button beckons then). */
  setReady(_ready: boolean): void {}

  protected pressDirection(dir: Dir): void {
    this.held = dir;
    this.moveQueued = dir;
    this.repeatLeft = MOVE_REPEAT * 1.6; // a short pause before auto-repeat kicks in
  }

  protected pressAction(): void {
    this.actionQueued = true;
  }

  poll(dt: number): PlayerCommands {
    const out: PlayerCommands = { move: this.moveQueued, action: this.actionQueued };
    this.moveQueued = null;
    this.actionQueued = false;

    if (this.held && !this.isHeld(this.held)) {
      // fall back to another direction that is still held
      this.held = DIRS.find((d) => this.isHeld(d)) ?? null;
      this.repeatLeft = MOVE_REPEAT;
    }
    if (this.held && !out.move) {
      this.repeatLeft -= dt;
      if (this.repeatLeft <= 0) {
        out.move = this.held;
        this.repeatLeft += MOVE_REPEAT;
      }
    }
    return out;
  }
}
