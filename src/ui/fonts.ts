import chewyUrl from '@fontsource/chewy/files/chewy-latin-400-normal.woff2?url';

/** Playful display font for the logo and big titles (latin only: no Polish letters like "ł"). */
export const DISPLAY_FONT = 'Chewy';

/** Loads the bundled display font; resolves even if loading fails (text falls back to sans-serif). */
export async function loadFonts(): Promise<void> {
  try {
    const face = new FontFace(DISPLAY_FONT, `url(${chewyUrl})`);
    document.fonts.add(await face.load());
  } catch {
    /* keep the fallback font */
  }
}
