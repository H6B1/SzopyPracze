import Phaser from 'phaser';
import { GAME_WIDTH, RACCOON_PLACEHOLDER_COLORS } from '../config';
import { PAL } from '../scene/palette';
import { UI, UI_FONT } from '../ui/theme';

const DEPTH = 1500;
const TIME_WARNING = 10; // s left when the clock turns coral

export interface HudPlayer {
  x: number; // center of the player's yard
  raccoon: number;
}

/** Score chip above each yard and the match clock in the top-right corner. */
export class Hud {
  private readonly scores: Phaser.GameObjects.Text[];
  private readonly clock: Phaser.GameObjects.Text;
  private readonly shown: number[];

  constructor(scene: Phaser.Scene, players: HudPlayer[]) {
    const g = scene.add.graphics().setDepth(DEPTH);
    this.shown = players.map(() => -1);
    this.scores = players.map((p, i) => {
      const w = 260;
      const y = 50;
      g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(p.x - w / 2, y - 32 + 5, w, 64, 24);
      g.fillStyle(UI.panel, 0.95).fillRoundedRect(p.x - w / 2, y - 32, w, 64, 24);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(p.x - w / 2, y - 32, w, 64, 24);
      g.fillStyle(RACCOON_PLACEHOLDER_COLORS[p.raccoon], 1).fillCircle(p.x - w / 2 + 34, y, 18);
      g.lineStyle(3, UI.ink, 1).strokeCircle(p.x - w / 2 + 34, y, 18);
      scene.add
        .text(p.x - w / 2 + 34, y, String(i + 1), { fontFamily: UI_FONT, fontSize: '24px', color: UI.inkCss, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(DEPTH);
      return scene.add
        .text(p.x + 22, y, '', { fontFamily: UI_FONT, fontSize: '40px', color: UI.inkCss, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(DEPTH);
    });

    const cx = GAME_WIDTH - 120;
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(cx - 90, 50 - 32 + 5, 180, 64, 24);
    g.fillStyle(UI.panel, 0.95).fillRoundedRect(cx - 90, 50 - 32, 180, 64, 24);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - 90, 50 - 32, 180, 64, 24);
    this.clock = scene.add
      .text(cx, 50, '', { fontFamily: UI_FONT, fontSize: '42px', color: UI.inkCss, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(DEPTH);
  }

  update(scores: number[], secondsLeft: number): void {
    scores.forEach((s, i) => {
      if (this.shown[i] === s) return;
      this.shown[i] = s;
      this.scores[i].setText(String(s));
    });
    const sec = Math.max(0, Math.ceil(secondsLeft));
    this.clock.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    this.clock.setColor(sec <= TIME_WARNING ? `#${PAL.coral.toString(16)}` : UI.inkCss);
  }
}
