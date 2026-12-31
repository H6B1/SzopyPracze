import Phaser from 'phaser';
import { boundCode, KEY_ACTIONS } from '../core/keys';
import { session } from '../core/session';
import { PlayerInput } from './PlayerInput';
import type { Dir } from './YardModel';

/** One player's keyboard keys (see core/keys.ts). */
export class KeyboardInput extends PlayerInput {
  private readonly down = new Set<string>(); // codes of the keys held now

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly playerIndex: number,
  ) {
    super();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  protected isHeld(dir: Dir): boolean {
    return this.down.has(session.keys[this.playerIndex][dir]);
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.scene.sys.isActive() || e.ctrlKey || e.altKey || e.metaKey) return; // paused, or a browser shortcut
    const code = boundCode(session.keys, e.code);
    const action = KEY_ACTIONS.find((a) => session.keys[this.playerIndex][a] === code);
    if (!action) return;
    e.preventDefault(); // no scrolling, no jumping to the next element
    if (e.repeat || this.down.has(code)) return;
    this.down.add(code);
    if (action === 'action') this.pressAction();
    else this.pressDirection(action);
  };

  // also while paused, so a key let go under the settings doesn't stay pressed
  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.down.delete(boundCode(session.keys, e.code));
  };

  private readonly onBlur = (): void => this.down.clear();

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
