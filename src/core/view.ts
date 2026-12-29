import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/**
 * The canvas fills the whole window: the scale manager (EXPAND) keeps at least GAME_WIDTH x GAME_HEIGHT design
 * pixels and adds more to the sides (or above and below) on screens with another shape. Nothing may assume
 * that the screen ends at the design size: backdrops and effects read the visible part from VIEW.
 */
export interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** World rectangle the current scene's camera shows. Updated by the scenes, read when drawing. */
export const VIEW: Edges = { left: 0, top: 0, right: GAME_WIDTH, bottom: GAME_HEIGHT };

/** Bigger than any screen: size of flat full-screen rectangles, so they never need resizing. */
export const COVER_ALL = 8000;

/** Shows the design area centered; `zoomTo` (w, h) lets a small panel grow on small screens. */
export function centerDesign(scene: Phaser.Scene, zoomTo?: { w: number; h: number }): void {
  const { width: w, height: h } = scene.scale.gameSize;
  const zoom = zoomTo && uiScale(scene) > 1 ? Phaser.Math.Clamp(Math.min(w / zoomTo.w, h / zoomTo.h), 1, uiScale(scene)) : 1;
  scene.cameras.main.setSize(w, h).setZoom(zoom).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
  if (zoomTo) return; // an overlay: the backdrop belongs to the scene underneath
  Object.assign(VIEW, { left: (GAME_WIDTH - w) / 2, right: (GAME_WIDTH + w) / 2, top: (GAME_HEIGHT - h) / 2, bottom: (GAME_HEIGHT + h) / 2 });
}

/** Where a pointer is in the scene's own coordinates (the camera may be shifted or zoomed). */
export function designPoint(scene: Phaser.Scene, p: Phaser.Input.Pointer): Phaser.Math.Vector2 {
  return scene.cameras.main.getWorldPoint(p.x, p.y);
}

/** Calls back when the screen changes its shape (rotated phone, fullscreen), until the scene shuts down. */
export function onViewChange(scene: Phaser.Scene, callback: () => void): void {
  let { width, height } = scene.scale.gameSize;
  const check = (size: Phaser.Structs.Size) => {
    if (size.width === width && size.height === height) return;
    ({ width, height } = size);
    callback();
  };
  scene.scale.on(Phaser.Scale.Events.RESIZE, check);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, check));
}

const COMFORT = 0.68; // CSS px per design px at which the UI is comfortable to read and touch
const UI_SCALE_MAX = 1.9;

/** How much bigger controls and texts must be drawn to stay usable on this screen (1 on big screens, up to 1.9 on phones). */
export function uiScale(scene: Phaser.Scene): number {
  const cssPerPx = scene.scale.displaySize.height / scene.scale.gameSize.height;
  return Phaser.Math.Clamp(COMFORT / Math.max(0.01, cssPerPx), 1, UI_SCALE_MAX);
}

/** Notch and rounded corners of a phone, in design px (see the CSS variables in style.css). */
export function safeInsets(scene: Phaser.Scene): Edges {
  const css = getComputedStyle(document.documentElement);
  const k = scene.scale.gameSize.height / Math.max(1, scene.scale.displaySize.height);
  const px = (side: string) => (parseFloat(css.getPropertyValue(`--safe-${side}`)) || 0) * k;
  return { left: px('left'), top: px('top'), right: px('right'), bottom: px('bottom') };
}
