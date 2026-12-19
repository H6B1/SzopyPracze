import { PAL } from '../scene/palette';

/** UI colors derived from the game's linocut palette, so menus match the scene. */
export const UI = {
  ink: PAL.outline, // outlines and text
  inkCss: '#24401e',
  button: 0xfbf3dc, // light cream (lighter than house walls)
  buttonSelected: PAL.hillMid,
  accent: PAL.mustard, // main actions: Start, Close
  panel: 0xfbf3dc,
  titleCss: '#e2674a', // coral, like the roofs
  dim: PAL.outline, // overlay behind modal panels
  shadowAlpha: 0.3,
} as const;

export const UI_FONT = 'sans-serif';
