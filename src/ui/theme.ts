import type { GameMode } from '../config';
import { BACKDROP, BACKDROPS, PAL } from '../scene/palette';

/** Mode-dependent UI colors (co-op is bluer); everything else stays the same in both modes. */
const MODE_UI = {
  versus: {
    button: 0xfbf3dc, // light cream (lighter than house walls)
    buttonSelected: PAL.hillMid as number,
    accent: PAL.mustard as number, // main actions: Start, Close
    panel: 0xfbf3dc,
  },
  coop: {
    button: 0xeef6fc,
    buttonSelected: 0x9fd0f0,
    accent: 0x6fb6ea,
    panel: 0xeef6fc,
  },
} satisfies Record<GameMode, object>;

/** UI colors derived from the game's linocut palette, so menus match the scene. Switched by applyModeTheme. */
export const UI = {
  ink: PAL.outline as number, // outlines and text
  inkCss: '#24401e',
  ...MODE_UI.versus,
  titleCss: '#e2674a', // coral, like the roofs
  dim: PAL.outline as number, // overlay behind modal panels
  shadowAlpha: 0.3,
};

/** Recolors the UI and the backdrop for a game mode (affects everything drawn afterwards). */
export function applyModeTheme(mode: GameMode): void {
  Object.assign(UI, MODE_UI[mode]);
  Object.assign(BACKDROP, BACKDROPS[mode]);
}

export const UI_FONT = 'sans-serif';
