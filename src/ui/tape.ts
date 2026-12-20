import Phaser from 'phaser';
import { PAL } from '../scene/palette';
import { DISPLAY_FONT } from './fonts';
import { UI } from './theme';

const TAPE_COLOR = 0xffc44a;
const INK = PAL.outline;
const RADIUS = 12;

/** Tilted yellow tape with hazard stripes at both ends and a label (mode name, "in progress"); tilted by `tilt` degrees, it sways gently. */
export function createTape(scene: Phaser.Scene, x: number, y: number, text: string, fontSize = 46, tilt = 8): Phaser.GameObjects.Container {
  const label = scene.add.text(0, 0, text, { fontFamily: DISPLAY_FONT, fontSize: `${fontSize}px`, color: UI.inkCss }).setOrigin(0.5);
  const h = Math.round(fontSize * 1.5);
  const k = h / 70; // stripes scale with the tape
  const lean = 12 * k; // how far a stripe leans over its height
  const stripe = 8 * k;
  const gap = 14 * k;
  const end = RADIUS + lean + 2 * gap + 6; // room at each end for the stripes, clear of the round corners
  const w = label.width + end * 2 + 10;
  const g = scene.add.graphics();
  g.fillStyle(INK, UI.shadowAlpha).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, RADIUS);
  g.fillStyle(TAPE_COLOR, 1).fillRoundedRect(-w / 2, -h / 2, w, h, RADIUS);
  // hazard stripes over the full height (the border covers their ends), away from the round corners
  g.fillStyle(INK, 0.85);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const bottom = side < 0 ? -w / 2 + RADIUS + i * gap : w / 2 - RADIUS - lean - stripe - (1 - i) * gap;
      g.fillPoints(
        [
          new Phaser.Math.Vector2(bottom + lean, -h / 2),
          new Phaser.Math.Vector2(bottom + lean + stripe, -h / 2),
          new Phaser.Math.Vector2(bottom + stripe, h / 2),
          new Phaser.Math.Vector2(bottom, h / 2),
        ],
        true,
      );
    }
  }
  g.lineStyle(5, INK, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, RADIUS);
  const tape = scene.add.container(x, y, [g, label]).setAngle(-tilt);
  scene.tweens.add({ targets: tape, angle: -tilt + 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return tape;
}
