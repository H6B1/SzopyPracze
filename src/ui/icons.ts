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
  arrowBack: 'icon-arrow-back',
  lock: 'icon-lock',
  keycap: 'icon-keycap',
  keycapMid: 'icon-keycap-mid',
  keycapWide: 'icon-keycap-wide',
  rain: 'icon-rain',
  puddles: 'icon-puddles',
  bird: 'icon-bird',
  ball: 'icon-ball',
  windStrong: 'icon-wind-strong',
  windLight: 'icon-wind-light',
  sun: 'icon-sun',
  friend: 'icon-friend',
  disaster: 'icon-disaster',
  smog: 'icon-smog',
  pigeon: 'icon-pigeon',
  foam: 'icon-foam',
  chain: 'icon-chain',
  rainbow: 'icon-rainbow',
  snow: 'icon-snow',
  plough: 'icon-plough',
  rainOrSnow: 'icon-rain-or-snow',
  spring: 'icon-spring',
  summer: 'icon-summer',
  autumn: 'icon-autumn',
  winter: 'icon-winter',
  random: 'icon-random',
} as const;

const CORAL = '#e2674a';
const WATER = '#4f9ad0';
const stroke = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;
const drop = (x: number, y: number) => `<path d="M${x} ${y - 9} Q${x + 7} ${y} ${x} ${y + 5} Q${x - 7} ${y} ${x} ${y - 9} Z" fill="${WATER}" ${stroke}/>`;
const swoosh = (y: number, len: number, width: number) =>
  `<path d="M6 ${y} H${6 + len} Q${14 + len} ${y} ${14 + len} ${y - 7} Q${14 + len} ${y - 13} ${8 + len} ${y - 12}" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round"/>`;

const flake = (cx: number, cy: number, r: number, width: number) =>
  [0, 60, 120]
    .map((a) => {
      const arm = `M${cx} ${cy - r} V${cy + r} M${cx - r * 0.35} ${cy - r * 0.85} L${cx} ${cy - r * 0.55} L${cx + r * 0.35} ${cy - r * 0.85} M${cx - r * 0.35} ${cy + r * 0.85} L${cx} ${cy + r * 0.55} L${cx + r * 0.35} ${cy + r * 0.85}`;
      return `<path d="${arm}" transform="rotate(${a} ${cx} ${cy})" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join('');
const petals = [0, 72, 144, 216, 288]
  .map((a) => `<ellipse cx="32" cy="17" rx="11" ry="14" transform="rotate(${a} 32 32)" fill="#f7b9cc" ${stroke}/>`)
  .join('');

export const KEYCAP_W = 44;
export const KEYCAP_MID_W = 72;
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
  [ICON.arrowBack]: {
    w: 56,
    h: 48,
    body: `<path d="M48 24 H14 M26 10 L11 24 L26 38" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  [ICON.lock]: {
    w: 64,
    h: 72,
    body:
      `<path d="M18 34 V22 Q18 8 32 8 Q46 8 46 22 V34" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>` +
      `<path d="M18 34 V22 Q18 8 32 8 Q46 8 46 22 V34" fill="none" stroke="#b8bfc4" stroke-width="6" stroke-linecap="round"/>` +
      `<rect x="8" y="32" width="48" height="36" rx="8" fill="#e0b04a" ${stroke}/>` +
      `<circle cx="32" cy="46" r="5" fill="${INK}"/><rect x="29.5" y="48" width="5" height="11" rx="2" fill="${INK}"/>`,
  },
  [ICON.keycap]: { w: KEYCAP_W, h: KEYCAP_H, body: keycap(KEYCAP_W) },
  [ICON.keycapMid]: { w: KEYCAP_MID_W, h: KEYCAP_H, body: keycap(KEYCAP_MID_W) },
  [ICON.keycapWide]: { w: KEYCAP_WIDE_W, h: KEYCAP_H, body: keycap(KEYCAP_WIDE_W) },
  // obstacles and helps (obstacle selector)
  [ICON.rain]: {
    w: 64,
    h: 64,
    body:
      `<path d="M14 36 Q4 36 6 27 Q8 19 17 21 Q19 10 31 10 Q43 10 45 21 Q57 19 58 29 Q58 36 50 36 Z" fill="#ffffff" ${stroke}/>` +
      drop(18, 48) + drop(32, 54) + drop(46, 48),
  },
  [ICON.rainOrSnow]: {
    w: 64,
    h: 64,
    body:
      `<path d="M14 36 Q4 36 6 27 Q8 19 17 21 Q19 10 31 10 Q43 10 45 21 Q57 19 58 29 Q58 36 50 36 Z" fill="#ffffff" ${stroke}/>` +
      drop(18, 49) + flake(42, 50, 10, 2.8),
  },
  [ICON.puddles]: {
    w: 64,
    h: 64,
    body:
      `<ellipse cx="32" cy="50" rx="27" ry="9" fill="${WATER}" ${stroke}/>` +
      `<ellipse cx="25" cy="48" rx="10" ry="2.5" fill="#bfe0f0"/>` +
      drop(14, 26) + drop(32, 18) + drop(50, 26),
  },
  [ICON.bird]: {
    w: 64,
    h: 64,
    body:
      `<path d="M8 34 L24 26 H44 L56 32 L44 40 H22 Z" fill="#4a4f5c" ${stroke}/>` +
      `<path d="M26 28 L14 8 L40 26 Z" fill="#353946" ${stroke}/>` +
      `<path d="M55 30 L62 33 L55 35 Z" fill="#e0b04a" stroke="${INK}" stroke-width="2"/>` +
      `<circle cx="48" cy="31" r="2.5" fill="#ffffff"/>` +
      `<path d="M30 44 Q35 46 34 52 Q33 58 29 54 Q26 50 30 44 Z" fill="#ffffff" stroke="#9a9a92" stroke-width="2"/>`,
  },
  [ICON.windStrong]: { w: 64, h: 64, body: swoosh(22, 34, 6) + swoosh(36, 42, 6) + swoosh(50, 28, 6) },
  [ICON.windLight]: {
    w: 64,
    h: 64,
    body:
      swoosh(30, 30, 3.5) + swoosh(46, 20, 3.5) +
      `<path d="M44 50 Q50 40 58 42 Q56 52 44 50 Z" fill="#8fb34a" stroke="${INK}" stroke-width="2.5"/>`,
  },
  [ICON.sun]: {
    w: 64,
    h: 64,
    body:
      `<path d="M32 32 L60.8 28.5 L60.8 35.5 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L54.8 49.9 L49.9 54.8 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L35.5 60.8 L28.5 60.8 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L14.1 54.8 L9.2 49.9 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L3.2 35.5 L3.2 28.5 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L9.2 14.1 L14.1 9.2 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L28.5 3.2 L35.5 3.2 Z" fill="#ffb347" ${stroke}/><path d="M32 32 L49.9 9.2 L54.8 14.1 Z" fill="#ffb347" ${stroke}/>` +
      `<circle cx="32" cy="32" r="15" fill="#ffd25a" ${stroke}/>`,
  },
  [ICON.disaster]: {
    w: 64,
    h: 64,
    body:
      `<path d="M32 6 L60 56 H4 Z" fill="#e0b04a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M32 23 V39" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="48" r="3.5" fill="${INK}"/>`,
  },
  [ICON.smog]: {
    w: 64,
    h: 64,
    body:
      `<path d="M10 58 V40 H26 V58 Z M34 58 V34 H52 V58 Z" fill="#b5524a" ${stroke}/>` +
      `<path d="M8 28 Q2 28 4 21 Q6 15 13 17 Q15 6 27 7 Q37 7 39 14 Q50 9 56 16 Q63 24 54 29 Q46 33 38 29 Q28 35 20 30 Q13 33 8 28 Z" fill="#5a5a55" ${stroke}/>`,
  },
  [ICON.pigeon]: {
    w: 64,
    h: 64,
    body:
      `<path d="M14 60 Q12 36 24 32 H42 Q54 38 52 60 Z" fill="#8b95a5" ${stroke}/>` +
      `<circle cx="33" cy="26" r="14" fill="#a3adbb" ${stroke}/><path d="M45 26 L58 31 L45 34 Z" fill="#e0b04a" ${stroke}/>` +
      `<path d="M28 23 H46 V29 Q37 33 28 29 Z" fill="${INK}"/>` +
      `<path d="M10 16 H56 M20 15 L23 4 H43 L46 15 Z" fill="#3a3f4a" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`,
  },
  [ICON.chain]: {
    // two links
    w: 64,
    h: 64,
    body: [[23, 40], [41, 24]]
      .map(([x, y]) => `<g transform="rotate(-42 ${x} ${y})" fill="none"><rect x="${x - 17}" y="${y - 10}" width="34" height="20" rx="10" stroke="${INK}" stroke-width="12"/><rect x="${x - 17}" y="${y - 10}" width="34" height="20" rx="10" stroke="#e0b04a" stroke-width="5"/></g>`)
      .join(''),
  },
  [ICON.foam]: {
    w: 64,
    h: 64,
    body: [[20, 42, 16], [44, 42, 17], [32, 26, 15], [51, 18, 7], [13, 16, 6]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#eaf7ff" ${stroke}/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#8fc9ee"/>`)
      .join(''),
  },
  [ICON.snow]: {
    w: 64,
    h: 64,
    body:
      `<path d="M14 36 Q4 36 6 27 Q8 19 17 21 Q19 10 31 10 Q43 10 45 21 Q57 19 58 29 Q58 36 50 36 Z" fill="#ffffff" ${stroke}/>` +
      flake(18, 49, 8, 2.5) + flake(33, 54, 8, 2.5) + flake(48, 49, 8, 2.5),
  },
  [ICON.spring]: { w: 64, h: 64, body: petals + `<circle cx="32" cy="32" r="9" fill="#f6d55c" ${stroke}/>` },
  [ICON.autumn]: {
    w: 64,
    h: 64,
    body:
      `<path d="M32 4 L39 17 L50 12 L47 26 L60 29 L49 39 L53 48 L37 46 L32 52 L27 46 L11 48 L15 39 L4 29 L17 26 L14 12 L25 17 Z" fill="#d96a2b" ${stroke}/>` +
      `<path d="M32 22 V60" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  [ICON.winter]: { w: 64, h: 64, body: flake(32, 32, 27, 5) },
  [ICON.random]: {
    w: 64,
    h: 64,
    body:
      `<rect x="8" y="8" width="48" height="48" rx="11" fill="#ffffff" ${stroke}/>` +
      [[21, 21], [43, 21], [32, 32], [21, 43], [43, 43]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${INK}"/>`).join(''),
  },
  [ICON.ball]: {
    // a cheeky raccoon kid with its tongue out
    w: 64,
    h: 64,
    body:
      `<circle cx="14" cy="15" r="9" fill="#a3a0a8" ${stroke}/><circle cx="50" cy="15" r="9" fill="#a3a0a8" ${stroke}/>` +
      `<circle cx="32" cy="34" r="25" fill="#a3a0a8" ${stroke}/><ellipse cx="32" cy="29" rx="22" ry="8.5" fill="${INK}"/>` +
      `<circle cx="22" cy="29" r="5.5" fill="#ffffff"/><circle cx="24" cy="29" r="2.8" fill="${INK}"/>` +
      `<path d="M37 30 Q42 25 47 30" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>` +
      `<path d="M31 46 V52 Q36 59 41 52 V44 Z" fill="${CORAL}" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M20 43 Q32 51 44 42" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="39" r="3.5" fill="${INK}"/>`,
  },
  [ICON.plough]: {
    w: 64,
    h: 64,
    body:
      `<path d="M4 48 V28 H24 V14 H38 L45 29 H50 V48 Z" fill="#f08a2c" ${stroke}/><path d="M29 19 H36 L40 29 H29 Z" fill="#cfe9ee" stroke="${INK}" stroke-width="2"/>` +
      `<rect x="28" y="7" width="7" height="7" fill="#e0b04a" stroke="${INK}" stroke-width="2.5"/><path d="M52 28 L57 28 L55 42 L61 55 L54 55 L50 44 Z" fill="#b4bec6" ${stroke}/>` +
      `<circle cx="14" cy="49" r="7" fill="${INK}"/><circle cx="38" cy="49" r="7" fill="${INK}"/><circle cx="14" cy="49" r="2.5" fill="#d9d9d9"/><circle cx="38" cy="49" r="2.5" fill="#d9d9d9"/>`,
  },
  [ICON.rainbow]: {
    w: 64,
    h: 64,
    body:
      `<path d="M4 50 A28 28 0 0 1 60 50 H44 A12 12 0 0 0 20 50 Z" fill="#ffffff" ${stroke}/>` +
      [[25.5, CORAL], [20.5, '#f0c850'], [15.5, WATER]].map(([r, color]) => `<path d="M${32 - +r} 50 A${r} ${r} 0 0 1 ${32 + +r} 50" fill="none" stroke="${color}" stroke-width="5"/>`).join(''),
  },
  [ICON.friend]: {
    w: 64,
    h: 64,
    body:
      `<path d="M8 12 H56 Q60 12 60 16 V40 Q60 44 56 44 H30 L18 56 L20 44 H8 Q4 44 4 40 V16 Q4 12 8 12 Z" fill="#ffffff" ${stroke}/>` +
      `<circle cx="20" cy="28" r="4" fill="${INK}"/><circle cx="32" cy="28" r="4" fill="${INK}"/><circle cx="44" cy="28" r="4" fill="${INK}"/>`,
  },
};

ICONS[ICON.summer] = ICONS[ICON.sun];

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
