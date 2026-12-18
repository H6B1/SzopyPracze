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

export const HOUSE_COLORS = [PAL.coral, PAL.teal, PAL.mustard] as const;

/** Multiply RGB by k (k<1 darker, k>1 lighter), clamped. Used for 3-tone shading. */
export function shade(color: number, k: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 255) * k));
  const gr = Math.min(255, Math.round(((color >> 8) & 255) * k));
  const b = Math.min(255, Math.round((color & 255) * k));
  return (r << 16) | (gr << 8) | b;
}
