import Phaser from 'phaser';
import { KEY_BINDINGS } from '../config';
import { DIRS, PlayerInput } from './PlayerInput';
import type { Dir } from './YardModel';

/** One player's keyboard keys (see KEY_BINDINGS). */
export class KeyboardInput extends PlayerInput {
  private readonly keys: Record<Dir | 'action', Phaser.Input.Keyboard.Key>;
  private readonly kb: Phaser.Input.Keyboard.KeyboardPlugin;

  constructor(scene: Phaser.Scene, playerIndex: number) {
    super();
    const b = KEY_BINDINGS[playerIndex];
    const kb = (this.kb = scene.input.keyboard!);
    const add = (name: string) => kb.addKey(name, true, false);
    this.keys = { up: add(b.up), down: add(b.down), left: add(b.left), right: add(b.right), action: add(b.action) };
    for (const dir of DIRS) this.keys[dir].on('down', () => this.pressDirection(dir));
    this.keys.action.on('down', () => this.pressAction());
  }

  protected isHeld(dir: Dir): boolean {
    return this.keys[dir].isDown;
  }

  destroy(): void {
    for (const key of Object.values(this.keys)) {
      key.removeAllListeners();
      this.kb.removeKey(key);
    }
  }
}
