import { audio } from '../audio/AudioEngine';
import { assignKey, isKeyAllowed, type KeyAction } from '../core/keys';
import { saveSession, session } from '../core/session';
import type { TranslationKey } from '../i18n/en';

/** A key picked on the screen, waiting for its replacement from the keyboard. */
export interface PickedKey {
  player: number;
  action: KeyAction;
}

/** Puts the pressed key in place of the picked one. Tells whether to keep waiting, and what to say to the player. */
export function replaceKey(picked: PickedKey, code: string): { picked?: PickedKey; message?: TranslationKey } {
  if (!isKeyAllowed(code)) return { picked, message: 'keys.refused' };
  const swapped = assignKey(session.keys, picked.player, picked.action, code);
  saveSession();
  audio.play('click');
  return { message: swapped ? 'keys.swapped' : undefined };
}
