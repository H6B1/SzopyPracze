import Phaser from 'phaser';
import { KEY_BINDINGS, MOVE_REPEAT } from '../config';
import type { Dir } from './YardModel';

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

export interface PlayerCommands {
  move: Dir | null;
  action: boolean;
}

/**
 * One player's keyboard: a step on key press, then repeated steps while the key is held;
 * the action fires once per press. The most recently pressed direction wins.
 */
export class KeyboardInput {
  private readonly keys: Record<Dir | 'action', Phaser.Input.Keyboard.Key>;
  private held: Dir | null = null;
  private repeatLeft = 0;
  private actionQueued = false;
  private moveQueued: Dir | null = null;

  private readonly kb: Phaser.Input.Keyboard.KeyboardPlugin;

  constructor(scene: Phaser.Scene, playerIndex: number) {
    const b = KEY_BINDINGS[playerIndex];
    const kb = (this.kb = scene.input.keyboard!);
    const add = (name: string) => kb.addKey(name, true, false);
    this.keys = { up: add(b.up), down: add(b.down), left: add(b.left), right: add(b.right), action: add(b.action) };
    for (const dir of DIRS) {
      this.keys[dir].on('down', () => {
        this.held = dir;
        this.moveQueued = dir;
        this.repeatLeft = MOVE_REPEAT * 1.6; // a short pause before auto-repeat kicks in
      });
    }
    this.keys.action.on('down', () => {
      this.actionQueued = true;
    });
  }

  poll(dt: number): PlayerCommands {
    const out: PlayerCommands = { move: this.moveQueued, action: this.actionQueued };
    this.moveQueued = null;
    this.actionQueued = false;

    if (this.held && !this.keys[this.held].isDown) {
      // fall back to another direction that is still held
      this.held = DIRS.find((d) => this.keys[d].isDown) ?? null;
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

  destroy(): void {
    for (const key of Object.values(this.keys)) {
      key.removeAllListeners();
      this.kb.removeKey(key);
    }
  }
}
