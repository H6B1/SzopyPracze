import Phaser from 'phaser';

// Small UI icons as inline SVG (generated in code, no files), so they look the same on every device
// instead of depending on how the system font draws symbols like ◀ ▶ ← →.

const INK = '#24401e';
const KEY_FILL = '#fbf3dc';
const SUPERSAMPLE = 2; // textures are rendered at 2x and shown at half size, for crisp edges

interface IconDef {
  w: number;
  h: number;
  body: string; // SVG content in a w x h viewBox
}

const chevron = (dir: 1 | -1): string => {
  const [a, b] = dir > 0 ? [16, 32] : [32, 16];
  return `<path d="M${a} 10 L${b} 24 L${a} 38" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
};

const keycap = (w: number) =>
  `<rect x="2" y="2" width="${w - 4}" height="40" rx="9" fill="${INK}" opacity="0.35"/>` +
  `<rect x="2" y="0" width="${w - 4}" height="38" rx="9" fill="${KEY_FILL}" stroke="${INK}" stroke-width="3"/>`;

export const ICON = {
  chevronLeft: 'icon-chevron-left',
  chevronRight: 'icon-chevron-right',
  arrowUp: 'icon-arrow-up', // rotate for the other directions
  keycap: 'icon-keycap',
  keycapWide: 'icon-keycap-wide',
} as const;

export const KEYCAP_W = 44;
export const KEYCAP_WIDE_W = 104;
export const KEYCAP_H = 44;

const ICONS: Record<string, IconDef> = {
  [ICON.chevronLeft]: { w: 48, h: 48, body: chevron(-1) },
  [ICON.chevronRight]: { w: 48, h: 48, body: chevron(1) },
  [ICON.arrowUp]: {
    w: 24,
    h: 24,
    body: `<path d="M12 3 L21 13 H15 V21 H9 V13 H3 Z" fill="${INK}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`,
  },
  [ICON.keycap]: { w: KEYCAP_W, h: KEYCAP_H, body: keycap(KEYCAP_W) },
  [ICON.keycapWide]: { w: KEYCAP_WIDE_W, h: KEYCAP_H, body: keycap(KEYCAP_WIDE_W) },
};

function svgUrl({ w, h, body }: IconDef): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * SUPERSAMPLE}" height="${h * SUPERSAMPLE}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Rasterizes all icons into textures; resolves when they are ready (call from the boot scene). */
export function loadIcons(scene: Phaser.Scene): Promise<void> {
  const jobs = Object.entries(ICONS).map(
    ([key, def]) =>
      new Promise<void>((resolve) => {
        if (scene.textures.exists(key)) return resolve();
        const img = new Image();
        img.onload = () => {
          scene.textures.addImage(key, img);
          resolve();
        };
        img.onerror = () => resolve(); // a missing icon must not block the game
        img.src = svgUrl(def);
      }),
  );
  return Promise.all(jobs).then(() => undefined);
}

/** Adds an icon image at its intended size (textures are supersampled). */
export function addIcon(scene: Phaser.Scene, x: number, y: number, key: string, scale = 1): Phaser.GameObjects.Image {
  return scene.add.image(x, y, key).setScale(scale / SUPERSAMPLE);
}
