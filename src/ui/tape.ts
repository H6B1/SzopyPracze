import Phaser from 'phaser';
import { PAL } from '../scene/palette';
import { DISPLAY_FONT } from './fonts';
import { UI } from './theme';

const TAPE_COLOR = 0xffc44a;
const INK = PAL.outline;

/** Tilted yellow tape with hazard stripes at both ends and a label (mode name, "in progress"); it sways gently. */
export function createTape(scene: Phaser.Scene, x: number, y: number, text: string, fontSize = 46): Phaser.GameObjects.Container {
  const label = scene.add.text(0, 0, text, { fontFamily: DISPLAY_FONT, fontSize: `${fontSize}px`, color: UI.inkCss }).setOrigin(0.5);
  const h = Math.round(fontSize * 1.5);
  const w = label.width + h;
  const g = scene.add.graphics();
  g.fillStyle(INK, UI.shadowAlpha).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 14);
  g.fillStyle(TAPE_COLOR, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  g.fillStyle(INK, 0.85);
  const k = h / 70; // stripes scale with the tape
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -w / 2 + 6 * k : w / 2 - 30 * k;
    for (let i = 0; i < 2; i++) {
      const sx = x0 + i * 12 * k;
      g.fillPoints(
        [
          new Phaser.Math.Vector2(sx, -h / 2 + 4),
          new Phaser.Math.Vector2(sx + 7 * k, -h / 2 + 4),
          new Phaser.Math.Vector2(sx - 5 * k, h / 2 - 4),
          new Phaser.Math.Vector2(sx - 12 * k, h / 2 - 4),
        ],
        true,
      );
    }
  }
  g.lineStyle(5, INK, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  const tape = scene.add.container(x, y, [g, label]).setAngle(-8);
  scene.tweens.add({ targets: tape, angle: -4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return tape;
}
