import type Phaser from 'phaser';
import { TOUCH_ACTION_SIZE, TOUCH_BUTTON_SIZE, TOUCH_BUTTON_SPACING, TOUCH_MULTI_SCALE_MAX } from '../config';
import type { ControlScheme } from '../core/session';
import { safeInsets, uiScale, VIEW, type Edges } from '../core/view';

/** Where one player's controls and instruction go, in screen (design) px. */
export interface ControlSpot {
  scheme: ControlScheme;
  /** Size of the touch pad (1 = the size on a big screen). */
  scale: number;
  cross: { x: number; y: number };
  action: { x: number; y: number };
  /** Keyboard players: center and room of the key hint. */
  keys: { x: number; y: number; maxW: number };
  /** Center and room of the player's instruction. */
  hint: { x: number; y: number; maxW: number };
}

/** How a match is placed on the screen: the zoom of the world and the spots of the HUD. */
export interface GameLayout {
  w: number;
  h: number;
  safe: Edges;
  /** Scale of the HUD (chips, texts); the touch pads have their own. */
  hud: number;
  zoom: number;
  spots: ControlSpot[];
  /** Some instructions are under the score chips (no room between the buttons). */
  topHints: boolean;
}

export const HINT_H = 62; // height of an instruction (times the HUD scale)
const EDGE = 18; // gap between the controls and the screen edge
const CROSS_R = TOUCH_BUTTON_SPACING + TOUCH_BUTTON_SIZE / 2;
const ACTION_R = TOUCH_ACTION_SIZE / 2 + 10;
const KEYS_H = 50;
const PAD_ROOM = 860; // a player's cross and action button stay at most this far apart on a shared screen
const HINT_MIN_ROOM = 360; // narrower than this between the buttons: the instruction goes under the score
const CHIP_ROOM = 88; // top strip of the score chips above the yards
const PADS_OVER_STREET = 60; // px of the pads that may reach over the sidewalk
const ZOOM_MAX = 2;

/**
 * Fits the playing field (`field`: world px that must be seen) into the screen as big as possible, between the HUD
 * and the controls, and points the main camera at it. One player gets the pad in the two bottom corners, under the
 * thumbs; more players share the bottom edge, each with an equal part of it.
 */
export function layoutGame(scene: Phaser.Scene, field: Edges, controls: ControlScheme[], teamHud: boolean): GameLayout {
  const { width: w, height: h } = scene.scale.gameSize;
  const safe = safeInsets(scene);
  const ui = uiScale(scene);
  const hud = 1 + (ui - 1) * 0.6;
  const n = controls.length;
  const slice = (w - safe.left - safe.right) / n;
  const single = n === 1;
  const scale = single ? ui : Math.min(ui, TOUCH_MULTI_SCALE_MAX, slice / (2 * (CROSS_R + ACTION_R) + 40));
  const crossR = CROSS_R * scale;
  const actionR = ACTION_R * scale;
  const hintH = HINT_H * hud;
  const floor = h - safe.bottom - EDGE;

  let topHints = false;
  const spots = controls.map((scheme, i): ControlSpot => {
    const middle = safe.left + slice * (i + 0.5);
    const half = single ? slice / 2 - EDGE : Math.min(slice / 2 - 12, (PAD_ROOM * scale) / 2);
    const cross = { x: middle - half + crossR, y: floor - crossR };
    const action = { x: middle + half - actionR, y: single ? floor - actionR - EDGE : cross.y };
    const keys = single ? { x: safe.left + EDGE + 190 * hud, y: floor - (KEYS_H * hud) / 2, maxW: 380 * hud } : { x: middle, y: floor - (KEYS_H * hud) / 2, maxW: slice - 2 * EDGE };
    const hint = { x: middle, y: floor - hintH / 2, maxW: slice - 2 * EDGE };
    if (scheme === 'touch') {
      const from = cross.x + crossR + EDGE;
      const to = action.x - actionR - EDGE;
      if (to - from >= HINT_MIN_ROOM) Object.assign(hint, { x: (from + to) / 2, maxW: to - from });
      else {
        topHints = true;
        hint.y = safe.top + CHIP_ROOM * hud + hintH / 2;
      }
    } else if (single) {
      hint.maxW = w - 2 * (keys.x + 200 * hud);
    } else {
      hint.y = keys.y - (KEYS_H * hud) / 2 - 6 - hintH / 2;
    }
    return { scheme, scale, cross, action, keys, hint };
  });

  const top = safe.top + (single || teamHud ? 8 : CHIP_ROOM * hud) + (topHints ? hintH : 0);
  const bottom = single
    ? hintH + EDGE + 10
    : Math.max(...controls.map((c) => (c === 'touch' ? 2 * crossR + EDGE - PADS_OVER_STREET : (KEYS_H + HINT_H) * hud + EDGE + 12))) + safe.bottom;
  const roomH = h - top - bottom;
  const zoom = Math.min((w - safe.left - safe.right) / (field.right - field.left), roomH / (field.bottom - field.top), ZOOM_MAX);

  // what is left over in height goes mostly to the sky
  const spare = Math.max(0, roomH - (field.bottom - field.top) * zoom);
  const viewTop = field.bottom - (h - bottom - spare * 0.3) / zoom;
  const centerX = (field.left + field.right) / 2 - (safe.left - safe.right) / 2 / zoom;
  Object.assign(VIEW, { left: centerX - w / 2 / zoom, right: centerX + w / 2 / zoom, top: viewTop, bottom: viewTop + h / zoom });
  scene.cameras.main
    .setSize(w, h)
    .setZoom(zoom)
    .centerOn(centerX, viewTop + h / 2 / zoom);
  return { w, h, safe, hud, zoom, spots, topHints };
}

/** Screen x of a world x under the main camera (the UI camera doesn't move). */
export function toScreenX(layout: GameLayout, worldX: number): number {
  return (worldX - VIEW.left) * layout.zoom;
}
