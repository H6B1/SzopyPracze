import Phaser from 'phaser';
import { VIEW } from '../core/view';

/** Bakes a Graphics into a texture covering the visible part of the world, as sharp as the camera's zoom shows it. */
function bakeLayer(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, depth: number): Phaser.GameObjects.RenderTexture {
  const zoom = scene.cameras.main.zoom;
  const w = Math.ceil((VIEW.right - VIEW.left) * zoom);
  const h = Math.ceil((VIEW.bottom - VIEW.top) * zoom);
  g.setScale(zoom).setPosition(-VIEW.left * zoom, -VIEW.top * zoom);
  const rt = scene.add
    .renderTexture(VIEW.left, VIEW.top, w, h)
    .setOrigin(0, 0)
    .setScale(1 / zoom)
    .setDepth(depth);
  rt.draw(g);
  (rt as unknown as { render?: () => void }).render?.();
  g.destroy();
  return rt;
}

/**
 * Runs `draw` on a temporary Graphics and bakes the result into a single static texture.
 * Graphics objects replay all their drawing commands every frame, which is far too slow for a big
 * scene, so everything that never changes is drawn once here.
 */
export function bakeStatic(scene: Phaser.Scene, draw: (g: Phaser.GameObjects.Graphics) => void, depth = 0): Phaser.GameObjects.RenderTexture {
  const g = scene.add.graphics();
  draw(g);
  return bakeLayer(scene, g, depth);
}

/**
 * Like bakeStatic, but draws into several Graphics at once and bakes each into its own texture
 * at the given depth, so moving objects can stand between the layers (e.g. behind the front fence).
 */
export function bakeLayers<T>(
  scene: Phaser.Scene,
  depths: number[],
  draw: (layers: Phaser.GameObjects.Graphics[]) => T,
): { result: T; textures: Phaser.GameObjects.RenderTexture[] } {
  const layers = depths.map(() => scene.add.graphics());
  const result = draw(layers);
  return { result, textures: layers.map((g, i) => bakeLayer(scene, g, depths[i])) };
}
