// Muted "linocut" palette inspired by engraved farm illustrations.
export const PAL = {
  sky: 0xbfe3d4,
  skyDeep: 0xa9d8c6,
  cloud: 0xffffff,
  hillFar: 0x9fcfa8,
  hillFarLine: 0x6fae7c,
  hillMid: 0xb3d46f,
  hillMidLine: 0x6f9a35,
  hillNear: 0x95b94e,
  hillNearLine: 0x4f7326,
  grass: 0x8fb34a,
  grassDark: 0x4a6b24,
  outline: 0x24401e,
  wall: 0xf4e4b8,
  wallShade: 0xe3cf9a,
  wood: 0xb9744a,
  woodDark: 0x7d4a2c,
  glass: 0xcfe9ee,
  road: 0x5e6b73,
  roadLine: 0xf4e4b8,
  sidewalk: 0xd9cfa8,
  coral: 0xe2674a,
  teal: 0x4f9a8f,
  mustard: 0xe0b04a,
  wire: 0x3c3a36,
} as const;


/** Sky and hill colors of the backdrop; each game mode has its own (co-op is bluer). */
export interface Backdrop {
  sky: number;
  skyDeep: number;
  hillFar: number;
  hillFarLine: number;
  hillMid: number;
  hillMidLine: number;
  hillNear: number;
  hillNearLine: number;
}

export const BACKDROPS = {
  versus: {
    sky: PAL.sky,
    skyDeep: PAL.skyDeep,
    hillFar: PAL.hillFar,
    hillFarLine: PAL.hillFarLine,
    hillMid: PAL.hillMid,
    hillMidLine: PAL.hillMidLine,
    hillNear: PAL.hillNear,
    hillNearLine: PAL.hillNearLine,
  },
  coop: {
    sky: 0xb2daf4,
    skyDeep: 0x92c6ec,
    hillFar: 0x98c4dc,
    hillFarLine: 0x6697bb,
    hillMid: 0xa3cfa6,
    hillMidLine: 0x5f9478,
    hillNear: 0x8cb96a,
    hillNearLine: 0x4b7642,
  },
} satisfies Record<string, Backdrop>;

/** Sky and hills currently drawn behind menus and the game (switched with the mode theme). */
export const BACKDROP: Backdrop = { ...BACKDROPS.versus };

// ---- winter DLC: the same scene under snow ----
const SNOW = { grass: 0xe4edf3, grassDark: 0x8ea9bd, hillMid: 0xeef4f8, hillNear: 0xd5e2ec, hillNearLine: 0x86a3b8 };
const SNOW_BACKDROP: Backdrop = {
  sky: 0xc6d6e4,
  skyDeep: 0xa9c0d6,
  hillFar: 0xb9cddd,
  hillFarLine: 0x8fabc2,
  hillMid: 0xd3e0ea,
  hillMidLine: 0x9db6c9,
  hillNear: 0xe6eef4,
  hillNearLine: 0xaec4d4,
};
const GREEN = Object.fromEntries(Object.keys(SNOW).map((k) => [k, PAL[k as keyof typeof SNOW]]));

/** Covers the scenery drawn from now on with snow, until the returned function brings the usual colors back. */
export function snowPalette(): () => void {
  const backdrop = { ...BACKDROP };
  Object.assign(PAL, SNOW);
  Object.assign(BACKDROP, SNOW_BACKDROP);
  return () => {
    Object.assign(PAL, GREEN);
    Object.assign(BACKDROP, backdrop);
  };
}

/** Multiply RGB by k (k<1 darker, k>1 lighter), clamped. Used for 3-tone shading. */
export function shade(color: number, k: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 255) * k));
  const gr = Math.min(255, Math.round(((color >> 8) & 255) * k));
  const b = Math.min(255, Math.round((color & 255) * k));
  return (r << 16) | (gr << 8) | b;
}
