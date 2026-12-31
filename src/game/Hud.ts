import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { coopStarsPerMin, RACCOON_COLORS } from '../config';
import { activePlayerCount, session } from '../core/session';
import { t } from '../i18n';
import type { GameLayout } from '../scene/gameLayout';
import { PAL } from '../scene/palette';
import { UI, UI_FONT } from '../ui/theme';
import { COOP_TEX, STAR_SIZE } from './coopTextures';
import { TEX } from './textures';

const DEPTH = 1500;
const TIME_WARNING = 10; // s left when the clock turns coral
const STAR_PX = 56;
const ROW_Y = 50; // middle of the top row
const CHIP_W = 260;
const CLOCK_W = 180;
const CLOCK_RIGHT = 250; // clock center from the right edge, left of the settings gear
const GAP = 14;

export interface HudPlayer {
  x: number; // wanted center of the player's chip on the screen
  raccoon: number;
}

/** Score chip of each player and the match clock along the top edge; co-op has the team score and stars under the clock. */
export class Hud {
  private readonly parts: Phaser.GameObjects.Container[] = [];
  private readonly scores: Phaser.GameObjects.Text[];
  private readonly clock: Phaser.GameObjects.Text;
  private readonly shown: number[];
  /** Co-op only: the shared team score under the clock. */
  private readonly team?: Phaser.GameObjects.Text;
  /** Co-op only: the stars earned so far, lit one by one during the match. */
  private stars: Phaser.GameObjects.Image[] = [];

  private readonly needs = coopStarsPerMin(activePlayerCount());

  /** `lit`: stars already shown as earned (when the HUD is rebuilt during a match). */
  constructor(private readonly scene: Phaser.Scene, players: HudPlayer[], layout: GameLayout, teamScore = false, public lit = 0) {
    const { w, hud, safe } = layout;
    const y = safe.top + ROW_Y * hud;
    const clockX = w - safe.right - CLOCK_RIGHT * hud;
    this.shown = players.map(() => -1);

    // each chip above its yard; when the last one would reach the clock, they are spread evenly instead
    const n = players.length - 1;
    const half = (CHIP_W / 2) * hud;
    const fit = (i: number): number => {
      const last = clockX - (CLOCK_W / 2 + GAP) * hud - half - (n - i) * (CHIP_W + GAP) * hud;
      return Math.max(safe.left + GAP * hud + half + i * (CHIP_W + GAP) * hud, Math.min(players[i].x, last));
    };
    const spread = n > 0 && fit(n) < players[n].x;

    this.scores = players.map((p, i) => {
      const x = spread ? fit(0) + ((fit(n) - fit(0)) * i) / n : fit(i);
      const score = this.text(22, 0, 40);
      // the player's raccoon peeking out of the chip, with the player number
      const g = this.panel(CHIP_W, 64, UI.panel);
      g.fillStyle(RACCOON_COLORS[p.raccoon], 0.6).fillCircle(-CHIP_W / 2 + 40, 2, 26);
      const face = scene.add.image(-CHIP_W / 2 + 40, 25, TEX.raccoon(p.raccoon)).setOrigin(0.5, 1).setScale(0.45);
      this.part(x, y, hud, [g, face, this.text(-CHIP_W / 2 + 82, 0, 26, String(i + 1)).setAlpha(0.6), score]);
      return score;
    });

    this.clock = this.text(0, 0, 42);
    this.part(clockX, y, hud, [this.panel(CLOCK_W, 64, UI.panel), this.clock]);

    if (teamScore) {
      this.team = this.text(0, 0, 34);
      this.stars = this.needs.map((_, k) => scene.add.image((k - 1) * (STAR_PX + 4), 60, COOP_TEX.star(k < lit)).setScale(STAR_PX / STAR_SIZE));
      this.part(clockX, y + 75 * hud, hud, [this.panel(220, 60, UI.accent), this.team, ...this.stars]);
    }
  }

  private text(x: number, y: number, size: number, value = ''): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, value, { fontFamily: UI_FONT, fontSize: `${size}px`, color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5);
  }

  private panel(w: number, h: number, fill: number): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 24);
    g.fillStyle(fill, 0.95).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    return g;
  }

  private part(x: number, y: number, scale: number, children: Phaser.GameObjects.GameObject[]): void {
    this.parts.push(this.scene.add.container(x, y, children).setScale(scale).setDepth(DEPTH));
  }

  update(scores: number[], secondsLeft: number): void {
    scores.forEach((s, i) => {
      if (!this.scores[i] || this.shown[i] === s) return;
      this.shown[i] = s;
      this.scores[i].setText(String(s));
    });
    const total = scores.reduce((a, b) => a + b, 0);
    this.team?.setText(`${t('hud.team')}: ${total}`);
    const earned = this.needs.filter((need) => total >= need * session.durationMin).length;
    while (this.lit < Math.min(earned, this.stars.length)) {
      const star = this.stars[this.lit++].setTexture(COOP_TEX.star(true));
      audio.play('deliver');
      this.scene.tweens.add({ targets: star, scale: (STAR_PX / STAR_SIZE) * 1.8, duration: 220, yoyo: true, ease: 'Sine.easeOut' });
    }
    const sec = Math.max(0, Math.ceil(secondsLeft));
    this.clock.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    this.clock.setColor(sec <= TIME_WARNING ? `#${PAL.coral.toString(16)}` : UI.inkCss);
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.stars);
    this.parts.forEach((p) => p.destroy());
  }
}
