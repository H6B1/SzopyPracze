import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { UI } from './theme';

export const GEAR_TEXTURE = 'ui-gear';
const SIZE = 96;
const STROKE = UI.ink;

/** Round gear icon drawn once into a texture (called from BootScene). */
export function createGearTexture(scene: Phaser.Scene): void {
  const c = SIZE / 2;
  const g = scene.make.graphics({}, false);
  // button disc with a soft drop shadow
  g.fillStyle(STROKE, UI.shadowAlpha).fillCircle(c, c + 4, c - 4);
  g.fillStyle(UI.button, 1).fillCircle(c, c, c - 6);
  g.lineStyle(5, STROKE, 1).strokeCircle(c, c, c - 6);
  // gear: teeth around a ring with a hole
  const teeth = 8;
  const rOuter = 30;
  const rInner = 22;
  const points: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const half = Math.PI / teeth;
    points.push(
      new Phaser.Math.Vector2(c + Math.cos(a - half * 0.95) * rInner, c + Math.sin(a - half * 0.95) * rInner),
      new Phaser.Math.Vector2(c + Math.cos(a - half * 0.45) * rOuter, c + Math.sin(a - half * 0.45) * rOuter),
      new Phaser.Math.Vector2(c + Math.cos(a + half * 0.45) * rOuter, c + Math.sin(a + half * 0.45) * rOuter),
      new Phaser.Math.Vector2(c + Math.cos(a + half * 0.95) * rInner, c + Math.sin(a + half * 0.95) * rInner),
    );
  }
  g.fillStyle(STROKE, 1).fillPoints(points, true);
  g.fillStyle(UI.button, 1).fillCircle(c, c, 9);
  g.generateTexture(GEAR_TEXTURE, SIZE, SIZE);
  g.destroy();
}

/**
 * Gear button that opens the settings overlay over the given scene: in the top-right corner, or `at` a given place
 * and size. Returns a function that removes it (it also goes away with the scene).
 */
export function addSettingsButton(scene: Phaser.Scene, at = { x: VIEW.right - 70, y: VIEW.top + 70, scale: 1 }): () => void {
  const open = () => {
    if (scene.scene.isActive('Settings') || scene.scene.isActive('Keys')) return;
    audio.play('click');
    scene.scene.pause();
    scene.scene.launch('Settings', { from: scene.scene.key });
  };
  const icon = scene.add
    .image(at.x, at.y, GEAR_TEXTURE)
    .setScale(at.scale)
    .setDepth(1500)
    .setInteractive({ useHandCursor: true });
  icon.on('pointerdown', () => {
    icon.setScale(0.92 * at.scale);
    open();
  });
  icon.on('pointerup', () => icon.setScale(at.scale));
  icon.on('pointerout', () => icon.setScale(at.scale));
  const reset = () => icon.setScale(at.scale);
  scene.events.on(Phaser.Scenes.Events.RESUME, reset);
  scene.input.keyboard?.on('keydown-ESC', open);
  // scene.events survive restarts, so drop our listeners when the scene shuts down
  const remove = () => {
    scene.events.off(Phaser.Scenes.Events.RESUME, reset);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, remove);
    scene.input.keyboard?.off('keydown-ESC', open);
    icon.destroy();
  };
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, remove);
  return remove;
}
