import type { ClothesItem } from './ClothesLine';

/** What the DLC do to everything outdoors, all the time. */
export interface Climate {
  /** Cracow: clean clothes turn black and dirty. */
  smog: boolean;
}

/** No DLC. */
export const MILD: Climate = { smog: false };

/** These clothes are outdoors now. */
export function exposeToClimate({ smog }: Climate, clothes: ClothesItem[]): void {
  if (!smog) return;
  for (const item of clothes) {
    if (item.state === 'dirty') continue;
    item.state = 'dirty';
    item.sooty = true;
    delete item.dried;
  }
}
