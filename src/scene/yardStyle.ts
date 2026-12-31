import { RACCOON_COUNT } from '../config';
import { PAL } from './palette';

export type TreeKind = 'oak' | 'pine' | 'apple' | 'birch' | 'none';
export type AtticWindow = 'round' | 'square' | 'none';

/** Everything that makes one player's yard look different from the others. */
export interface YardStyle {
  /** The UFO was here: a crater instead of the house. */
  ruined?: boolean;
  roofColor: number;
  wallColor: number;
  accentColor: number; // shutters, gate, flower box
  treeKind: TreeKind;
  flowerColors: number[];
  bushCount: number; // 0..3
  hasShutters: boolean;
  hasChimney: boolean;
  chimneyOnLeftSlope: boolean;
  atticWindow: AtticWindow;
}

const PINK = 0xf2a6b8;
const YELLOW = 0xf6d55c;
const WHITE = 0xfff6e6;
const PURPLE = 0xb79ae0;
const ORANGE = 0xf2a15c;
const SKY = 0x8ec9f0;

// One entry per raccoon, so the yard follows the chosen raccoon (index = raccoon number).
const STYLES: YardStyle[] = [
  { roofColor: PAL.coral, wallColor: PAL.wall, accentColor: PAL.teal, treeKind: 'oak', flowerColors: [PINK, YELLOW], bushCount: 2, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'round' },
  { roofColor: PAL.teal, wallColor: 0xe6efe0, accentColor: PAL.coral, treeKind: 'pine', flowerColors: [WHITE, PURPLE], bushCount: 3, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'square' },
  { roofColor: PAL.mustard, wallColor: 0xf7ddc4, accentColor: 0xc4553a, treeKind: 'apple', flowerColors: [ORANGE, YELLOW], bushCount: 1, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'round' },
  { roofColor: 0x7a6bb0, wallColor: 0xf3e4d0, accentColor: 0xe0b04a, treeKind: 'birch', flowerColors: [PURPLE, WHITE], bushCount: 2, hasShutters: true, hasChimney: false, chimneyOnLeftSlope: false, atticWindow: 'none' },
  { roofColor: 0xd9776a, wallColor: 0xdcebf2, accentColor: 0x4f9a8f, treeKind: 'oak', flowerColors: [SKY, WHITE], bushCount: 3, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'square' },
  { roofColor: 0x5b8f5a, wallColor: 0xf6e8c8, accentColor: PAL.coral, treeKind: 'pine', flowerColors: [PINK, WHITE], bushCount: 2, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'round' },
  { roofColor: 0xc98a4b, wallColor: 0xf0d9e0, accentColor: 0x7a6bb0, treeKind: 'apple', flowerColors: [YELLOW, ORANGE], bushCount: 1, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'square' },
  { roofColor: 0x4a78a8, wallColor: 0xf7efd8, accentColor: 0xe2674a, treeKind: 'birch', flowerColors: [ORANGE, PINK], bushCount: 3, hasShutters: true, hasChimney: false, chimneyOnLeftSlope: false, atticWindow: 'round' },
  { roofColor: 0xb5524a, wallColor: 0xe9e4f2, accentColor: PAL.mustard, treeKind: 'none', flowerColors: [WHITE, PINK, YELLOW], bushCount: 2, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'none' },
  { roofColor: 0x3f8f87, wallColor: 0xf9ecd0, accentColor: 0xc4553a, treeKind: 'oak', flowerColors: [SKY, PURPLE], bushCount: 1, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'square' },
  { roofColor: 0x8c3f4a, wallColor: 0xf4e2cf, accentColor: 0x39607a, treeKind: 'pine', flowerColors: [WHITE, ORANGE], bushCount: 2, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'round' },
  { roofColor: 0x5a6fa0, wallColor: 0xeaf0f6, accentColor: 0xe2674a, treeKind: 'birch', flowerColors: [SKY, PURPLE], bushCount: 1, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'round' },
  { roofColor: 0x5c4a86, wallColor: 0xe4dcef, accentColor: 0x6fae7c, treeKind: 'pine', flowerColors: [PURPLE, ORANGE], bushCount: 3, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'round' },
  { roofColor: 0xe08fb0, wallColor: 0xfff1ee, accentColor: 0x7fb8b0, treeKind: 'apple', flowerColors: [PINK, WHITE], bushCount: 3, hasShutters: true, hasChimney: false, chimneyOnLeftSlope: false, atticWindow: 'round' },
  { roofColor: 0x3f6fc0, wallColor: 0xfbe9c6, accentColor: 0xd8503c, treeKind: 'oak', flowerColors: [YELLOW, SKY], bushCount: 2, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'square' },
  { roofColor: 0xe0a92e, wallColor: 0xfdf3d0, accentColor: 0x6b4a33, treeKind: 'apple', flowerColors: [YELLOW, WHITE], bushCount: 3, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'round' },
  { roofColor: 0x6f7a86, wallColor: 0xdfe3e6, accentColor: 0x8c3f4a, treeKind: 'oak', flowerColors: [WHITE, SKY], bushCount: 2, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'square' },
  { roofColor: 0xd9684a, wallColor: 0xffffff, accentColor: 0x4f8f5a, treeKind: 'none', flowerColors: [ORANGE, YELLOW], bushCount: 1, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, atticWindow: 'none' },
  { roofColor: 0x94603a, wallColor: 0xf0d8b0, accentColor: 0x4a78a8, treeKind: 'none', flowerColors: [YELLOW, ORANGE], bushCount: 1, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: true, atticWindow: 'square' },
  { roofColor: 0x5fa84f, wallColor: 0xe8f3d6, accentColor: 0xe0a92e, treeKind: 'pine', flowerColors: [PINK, YELLOW, WHITE], bushCount: 3, hasShutters: true, hasChimney: false, chimneyOnLeftSlope: false, atticWindow: 'round' },
];

export function yardStyleFor(raccoonIndex: number): YardStyle {
  return STYLES[((raccoonIndex % RACCOON_COUNT) + RACCOON_COUNT) % STYLES.length];
}
