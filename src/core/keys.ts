import { KEY_BINDINGS, MAX_PLAYERS } from '../config';

/** What a player's key does. */
export const KEY_ACTIONS = ['up', 'left', 'down', 'right', 'action'] as const;
export type KeyAction = (typeof KEY_ACTIONS)[number];
/** One player's keys as KeyboardEvent.code: the place on the keyboard, so left and right Shift or the numpad are separate keys. */
export type KeyMap = Record<KeyAction, string>;

/** Ctrl, Alt and Meta make browser shortcuts with the other players' keys (Ctrl+W closes the game); Esc opens the settings. */
const RESERVED = /^(Escape|Control(Left|Right)|Alt(Left|Right)|Meta(Left|Right)|OS(Left|Right)|ContextMenu|F\d+|PrintScreen|Unidentified|)$/;

export function isKeyAllowed(code: string): boolean {
  return !RESERVED.test(code);
}

export function defaultKeys(): KeyMap[] {
  return KEY_BINDINGS.map((b) => ({ ...b }));
}

/** Saved keys, or the default ones when anything is not allowed or used twice. Players missing in an older save get their default keys. */
export function readKeys(raw: unknown): KeyMap[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_PLAYERS) return defaultKeys();
  const maps = raw.map((m) => Object.fromEntries(KEY_ACTIONS.map((a) => [a, m?.[a]])) as KeyMap);
  const codes = maps.flatMap((m) => Object.values(m));
  const valid = codes.every((c) => typeof c === 'string' && isKeyAllowed(c)) && new Set(codes).size === codes.length;
  if (!valid) return defaultKeys();
  // a default key that somebody else took is replaced with one that nobody uses
  const used = new Set(codes);
  const all = defaultKeys();
  const missing = all.slice(maps.length);
  const spare = all.flatMap((m) => Object.values(m)).filter((c) => !used.has(c) && !missing.some((m) => Object.values(m).includes(c)));
  for (const map of missing) for (const a of KEY_ACTIONS) if (used.has(map[a])) map[a] = spare.shift()!;
  return [...maps, ...missing];
}

/** Gives a key to a player. If the key had another job, that job gets the replaced key; returns whether they were swapped. */
export function assignKey(maps: KeyMap[], player: number, action: KeyAction, code: string): boolean {
  const old = maps[player][action];
  if (old === code) return false;
  let swapped = false;
  for (const map of maps) {
    for (const a of KEY_ACTIONS) {
      if (map[a] !== code) continue;
      map[a] = old;
      swapped = true;
    }
  }
  maps[player][action] = code;
  return swapped;
}

/** The code to look up in the key maps: the numpad's Enter works as Enter unless somebody has it as their own key. */
export function boundCode(maps: KeyMap[], code: string): string {
  return code === 'NumpadEnter' && !maps.some((m) => Object.values(m).includes(code)) ? 'Enter' : code;
}
