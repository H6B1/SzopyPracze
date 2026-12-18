import { RACCOON_COUNT } from '../config';
import { PAL } from './palette';

export type TreeKind = 'oak' | 'pine' | 'apple' | 'birch' | 'none';
export type AtticWindow = 'round' | 'square' | 'none';

/** Everything that makes one player's yard look different from the others. */
export interface YardStyle {
  roofColor: number;
  wallColor: number;
  accentColor: number; // shutters, gate, flower box
  treeKind: TreeKind;
  flowerColors: number[];
  bushCount: number; // 0..3
  hasShutters: boolean;
  hasChimney: boolean;
  chimneyOnLeftSlope: boolean;
  hasMailbox: boolean;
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
  { roofColor: PAL.coral, wallColor: PAL.wall, accentColor: PAL.teal, treeKind: 'oak', flowerColors: [PINK, YELLOW], bushCount: 2, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, hasMailbox: true, atticWindow: 'round' },
  { roofColor: PAL.teal, wallColor: 0xe6efe0, accentColor: PAL.coral, treeKind: 'pine', flowerColors: [WHITE, PURPLE], bushCount: 3, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, hasMailbox: false, atticWindow: 'square' },
  { roofColor: PAL.mustard, wallColor: 0xf7ddc4, accentColor: 0xc4553a, treeKind: 'apple', flowerColors: [ORANGE, YELLOW], bushCount: 1, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: false, hasMailbox: true, atticWindow: 'round' },
  { roofColor: 0x7a6bb0, wallColor: 0xf3e4d0, accentColor: 0xe0b04a, treeKind: 'birch', flowerColors: [PURPLE, WHITE], bushCount: 2, hasShutters: true, hasChimney: false, chimneyOnLeftSlope: false, hasMailbox: false, atticWindow: 'none' },
  { roofColor: 0xd9776a, wallColor: 0xdcebf2, accentColor: 0x4f9a8f, treeKind: 'oak', flowerColors: [SKY, WHITE], bushCount: 3, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, hasMailbox: true, atticWindow: 'square' },
  { roofColor: 0x5b8f5a, wallColor: 0xf6e8c8, accentColor: PAL.coral, treeKind: 'pine', flowerColors: [PINK, WHITE], bushCount: 2, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: false, hasMailbox: false, atticWindow: 'round' },
  { roofColor: 0xc98a4b, wallColor: 0xf0d9e0, accentColor: 0x7a6bb0, treeKind: 'apple', flowerColors: [YELLOW, ORANGE], bushCount: 1, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: true, hasMailbox: true, atticWindow: 'square' },
  { roofColor: 0x4a78a8, wallColor: 0xf7efd8, accentColor: 0xe2674a, treeKind: 'birch', flowerColors: [ORANGE, PINK], bushCount: 3, hasShutters: true, hasChimney: false, chimneyOnLeftSlope: false, hasMailbox: true, atticWindow: 'round' },
  { roofColor: 0xb5524a, wallColor: 0xe9e4f2, accentColor: PAL.mustard, treeKind: 'none', flowerColors: [WHITE, PINK, YELLOW], bushCount: 2, hasShutters: false, hasChimney: true, chimneyOnLeftSlope: true, hasMailbox: false, atticWindow: 'none' },
  { roofColor: 0x3f8f87, wallColor: 0xf9ecd0, accentColor: 0xc4553a, treeKind: 'oak', flowerColors: [SKY, PURPLE], bushCount: 1, hasShutters: true, hasChimney: true, chimneyOnLeftSlope: false, hasMailbox: true, atticWindow: 'square' },
];

export function yardStyleFor(raccoonIndex: number): YardStyle {
  return STYLES[((raccoonIndex % RACCOON_COUNT) + RACCOON_COUNT) % STYLES.length];
}
