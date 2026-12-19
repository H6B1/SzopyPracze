import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/**
 * Runs `draw` on a temporary Graphics and bakes the result into a single static texture.
 * Graphics objects replay all their drawing commands every frame, which is far too slow for a big
 * scene, so everything that never changes is drawn once here.
 */
export function bakeStatic<T>(scene: Phaser.Scene, draw: (g: Phaser.GameObjects.Graphics) => T, depth = 0): T {
  const g = scene.add.graphics();
  const result = draw(g);
  const rt = scene.add.renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0, 0).setDepth(depth);
  rt.draw(g);
  (rt as unknown as { render?: () => void }).render?.();
  g.destroy();
  return result;
}
