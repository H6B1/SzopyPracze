import type { GameMode, Season } from '../config';
import { BACKDROP, BACKDROPS, PAL, type Backdrop } from './palette';

/** The bus the kids come on: there is no school in summer. */
export type BusKind = 'school' | 'schoolSnowy' | 'city';

/** What a season changes in the look of a match; the scene is drawn with whatever is current. */
export interface SeasonLook {
  pal: Partial<typeof PAL>;
  backdrop: Partial<Backdrop>;
  /** Leaves blown by the wind (snowflakes and petals are leaves too). */
  windTints: number[];
  /** Small things drifting in the air all the time. */
  drift: { kind: 'leaf' | 'flake'; tints: number[]; perSecond: number; fall: number } | null;
  /** Lying around on the lawns. */
  litter: { kind: 'flowers' | 'leaves' | 'drifts'; colors: number[] } | null;
  /** Flower patches in the yards. */
  flowers: boolean;
  /** Color of blossom on the leafy trees. */
  blossom: number | null;
  /** Snow on roofs, trees, bushes and fences; snow instead of rain, a snowball instead of a ball. */
  snow: boolean;
  bus: BusKind;
}

const PLAIN: SeasonLook = {
  pal: {},
  backdrop: {},
  windTints: [0x8fb34a, 0xe0b04a, 0xe2674a, 0xb9744a, 0x6fae7c, 0xc4553a],
  drift: null,
  litter: null,
  flowers: true,
  blossom: null,
  snow: false,
  bus: 'school',
};

const LOOKS: Record<Season, Partial<SeasonLook>> = {
  spring: {
    pal: { grass: 0x98c455, grassDark: 0x4f7a2a, hillMid: 0xbfe07c, hillNear: 0xa0cc57 },
    backdrop: { hillMid: 0xbfe07c, hillNear: 0xa0cc57 },
    windTints: [0xf7b9cc, 0xffffff, 0xf4a6c0, 0x9fca5a],
    drift: { kind: 'leaf', tints: [0xf7b9cc, 0xffffff, 0xfbd3df], perSecond: 4.5, fall: 45 },
    litter: { kind: 'flowers', colors: [0xffffff, 0xf7b9cc, 0xf6d55c, 0xb79ae0] },
    blossom: 0xfbc6d6,
  },
  summer: {
    pal: { grass: 0x93ae40, grassDark: 0x4a6b24, hillMid: 0xc4d464, hillNear: 0xa3b844 },
    backdrop: { sky: 0xa8dcf0, skyDeep: 0x8ecdea, hillFar: 0xa8cf94, hillMid: 0xc4d464, hillNear: 0xa3b844, hillNearLine: 0x5a7526 },
    litter: { kind: 'flowers', colors: [0xf6d55c, 0xe2674a] },
    bus: 'city',
  },
  autumn: {
    pal: { grass: 0xb3a34a, grassDark: 0x8a5524, hillMid: 0xe6ab42, hillNear: 0xc08f3c, hillNearLine: 0xc4622a },
    backdrop: { sky: 0xd6d9c8, skyDeep: 0xc7c6ae, hillFar: 0xc9b27a, hillFarLine: 0xa5824a, hillMid: 0xd69a46, hillMidLine: 0x9a5f28, hillNear: 0xb98a3c, hillNearLine: 0x80531f },
    windTints: [0xe0a02f, 0xd96a2b, 0xb4432a, 0x9a6a32, 0xf0c04a],
    drift: { kind: 'leaf', tints: [0xe0a02f, 0xd96a2b, 0xb4432a, 0x9a6a32], perSecond: 5.5, fall: 70 },
    litter: { kind: 'leaves', colors: [0xe0a02f, 0xd96a2b, 0xb4432a, 0x9a6a32] },
    flowers: false,
  },
  winter: {
    pal: { grass: 0xdfe8ec, grassDark: 0x7b93a3, hillMid: 0xffffff, hillNear: 0xd3e0e8, hillNearLine: 0x8ba7a0 },
    backdrop: { sky: 0xc3d2de, skyDeep: 0xafc0d0, hillFar: 0xd5e2ea, hillFarLine: 0x9bb2c4, hillMid: 0xe9f0f4, hillMidLine: 0xa9bfcd, hillNear: 0xdbe6ed, hillNearLine: 0x90a9ba },
    windTints: [0xffffff, 0xe6f2fa, 0xd4e8f6],
    drift: { kind: 'flake', tints: [0xffffff], perSecond: 18, fall: 75 },
    litter: { kind: 'drifts', colors: [0xffffff] },
    flowers: false,
    snow: true,
    bus: 'schoolSnowy',
  },
};

const BASE_PAL = { ...PAL };

/** The look everything is drawn with right now (outside a match: the plain one). */
export const LOOK: SeasonLook = { ...PLAIN };

/** Recolors the scene for a season (null: back to the plain look of the menus). Affects everything drawn afterwards. */
export function applySeasonLook(season: Season | null, mode: GameMode): void {
  const look = season ? LOOKS[season] : {};
  Object.assign(PAL, BASE_PAL, look.pal);
  Object.assign(BACKDROP, BACKDROPS[mode], look.backdrop);
  Object.assign(LOOK, PLAIN, look);
}
