import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { COOP_STARS_PER_MIN, GAME_WIDTH, RACCOON_COLORS } from '../config';
import { session } from '../core/session';
import { t } from '../i18n';
import { PAL } from '../scene/palette';
import { UI, UI_FONT } from '../ui/theme';
import { COOP_TEX, STAR_SIZE } from './coopTextures';
import { TEX } from './textures';

const DEPTH = 1500;
const TIME_WARNING = 10; // s left when the clock turns coral
const STAR_PX = 56;

export interface HudPlayer {
  x: number; // center of the player's yard
  raccoon: number;
}

/** Score chip above each yard and the match clock in the top-right corner. */
export class Hud {
  private readonly scores: Phaser.GameObjects.Text[];
  private readonly clock: Phaser.GameObjects.Text;
  private readonly shown: number[];
  /** Co-op only: the shared team score under the clock. */
  private readonly team?: Phaser.GameObjects.Text;
  /** Co-op only: the stars earned so far, lit one by one during the match. */
  private stars: Phaser.GameObjects.Image[] = [];
  private lit = 0;

  constructor(private readonly scene: Phaser.Scene, players: HudPlayer[], teamScore = false) {
    const g = scene.add.graphics().setDepth(DEPTH);
    this.shown = players.map(() => -1);
    this.scores = players.map((p, i) => {
      const w = 260;
      const y = 50;
      g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(p.x - w / 2, y - 32 + 5, w, 64, 24);
      g.fillStyle(UI.panel, 0.95).fillRoundedRect(p.x - w / 2, y - 32, w, 64, 24);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(p.x - w / 2, y - 32, w, 64, 24);
      // the player's raccoon peeking out of the chip, with the player number
      g.fillStyle(RACCOON_COLORS[p.raccoon], 0.6).fillCircle(p.x - w / 2 + 40, y + 2, 26);
      scene.add.image(p.x - w / 2 + 40, y + 25, TEX.raccoon(p.raccoon)).setOrigin(0.5, 1).setScale(0.45).setDepth(DEPTH);
      scene.add
        .text(p.x - w / 2 + 82, y, String(i + 1), { fontFamily: UI_FONT, fontSize: '26px', color: UI.inkCss, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setAlpha(0.6)
        .setDepth(DEPTH);
      return scene.add
        .text(p.x + 22, y, '', { fontFamily: UI_FONT, fontSize: '40px', color: UI.inkCss, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(DEPTH);
    });

    const cx = GAME_WIDTH - 250; // left of the settings gear in the corner
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(cx - 90, 50 - 32 + 5, 180, 64, 24);
    g.fillStyle(UI.panel, 0.95).fillRoundedRect(cx - 90, 50 - 32, 180, 64, 24);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - 90, 50 - 32, 180, 64, 24);
    this.clock = scene.add
      .text(cx, 50, '', { fontFamily: UI_FONT, fontSize: '42px', color: UI.inkCss, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(DEPTH);

    if (teamScore) {
      const ty = 125;
      g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(cx - 110, ty - 30 + 5, 220, 60, 24);
      g.fillStyle(UI.accent, 0.95).fillRoundedRect(cx - 110, ty - 30, 220, 60, 24);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - 110, ty - 30, 220, 60, 24);
      this.team = scene.add
        .text(cx, ty, '', { fontFamily: UI_FONT, fontSize: '34px', color: UI.inkCss, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(DEPTH);
      this.stars = COOP_STARS_PER_MIN.map((_, k) =>
        scene.add.image(cx + (k - 1) * (STAR_PX + 4), ty + 60, COOP_TEX.star(false)).setScale(STAR_PX / STAR_SIZE).setDepth(DEPTH),
      );
    }
  }

  update(scores: number[], secondsLeft: number): void {
    scores.forEach((s, i) => {
      if (!this.scores[i] || this.shown[i] === s) return;
      this.shown[i] = s;
      this.scores[i].setText(String(s));
    });
    const total = scores.reduce((a, b) => a + b, 0);
    this.team?.setText(`${t('hud.team')}: ${total}`);
    const earned = COOP_STARS_PER_MIN.filter((need) => total >= need * session.durationMin).length;
    while (this.lit < Math.min(earned, this.stars.length)) {
      const star = this.stars[this.lit++].setTexture(COOP_TEX.star(true));
      audio.play('deliver');
      this.scene.tweens.add({ targets: star, scale: (STAR_PX / STAR_SIZE) * 1.8, duration: 220, yoyo: true, ease: 'Sine.easeOut' });
    }
    const sec = Math.max(0, Math.ceil(secondsLeft));
    this.clock.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    this.clock.setColor(sec <= TIME_WARNING ? `#${PAL.coral.toString(16)}` : UI.inkCss);
  }
}
