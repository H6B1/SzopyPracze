import type { ClothesItem } from './ClothesLine';

/** What the DLC do to everything outdoors, all the time. */
export interface Climate {
  /** Cracow: clean clothes turn black and dirty. */
  smog: boolean;
  /** Winter: clean clothes freeze solid and don't dry any more. */
  winter: boolean;
}

/** No DLC. */
export const MILD: Climate = { smog: false, winter: false };

/** These clothes are outdoors now. */
export function exposeToClimate({ smog, winter }: Climate, clothes: ClothesItem[]): void {
  if (!smog && !winter) return;
  for (const item of clothes) {
    if (item.state === 'dirty') continue;
    if (winter) {
      item.state = 'wet';
      item.iced = true;
    }
    if (!smog) continue;
    item.state = 'dirty';
    item.sooty = true;
    delete item.dried;
  }
}
