import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { PIGEON_PATIENCE } from '../config';
import { VIEW } from '../core/view';
import type { PigeonGang } from '../game/pigeons';
import { bake, fillOutlined, TEX } from '../game/textures';
import { floorDepth } from '../scene/drawCoop';
import type { GardenGrid, Point } from '../scene/gardenGrid';
import { PAL } from '../scene/palette';
import { UI } from '../ui/theme';

type G = Phaser.GameObjects.Graphics;

const PIGEON_TEX = { boss: 'pigeon-boss', pal: 'pigeon-pal', bread: 'pigeon-bread' } as const;
const INK = PAL.outline;
const W = 70;
const H = 84;
const AIR_DEPTH = 902; // flying, or sitting on the wire
const FLY_SPEED = 4; // part of the way left, per second
const ARRIVED = 12; // px from the place: feet on the ground
const SPOTS = [[0, 6], [-40, -8], [40, -4]] as const; // the boss in front, a pal on each side
const BUBBLE_Y = -120;
const BAR_W = 60;

function drawPigeon(g: G, boss: boolean): void {
  g.lineStyle(4, PAL.coral, 1).lineBetween(28, 72, 28, 82).lineBetween(40, 72, 40, 82);
  fillOutlined(g, [[16, 58], [2, 72], [18, 72]], 0x6d7685); // tail
  g.fillStyle(0x8b95a5, 1).fillEllipse(34, 58, 42, 36);
  g.lineStyle(3, INK, 1).strokeEllipse(34, 58, 42, 36);
  g.fillStyle(0x6d7685, 1).fillEllipse(28, 59, 26, 18);
  g.fillStyle(0x5f9a86, 1).fillEllipse(40, 44, 22, 14); // shiny neck
  g.fillStyle(0xa3adbb, 1).fillCircle(42, 31, 13);
  g.lineStyle(3, INK, 1).strokeCircle(42, 31, 13);
  fillOutlined(g, [[53, 29], [66, 34], [53, 37]], PAL.mustard, 2);
  if (!boss) {
    g.fillStyle(0xffffff, 1).fillCircle(46, 29, 5);
    g.fillStyle(INK, 1).fillCircle(47, 29, 2.5);
    g.lineStyle(3, INK, 1).lineBetween(39, 21, 51, 25); // a mean brow
    return;
  }
  g.fillStyle(INK, 1).fillRoundedRect(38, 25, 17, 8, 3); // dark glasses
  fillOutlined(g, [[28, 18], [31, 4], [51, 4], [55, 18]], 0x3a3f4a); // the hat
  g.fillStyle(PAL.coral, 1).fillRect(30, 13, 24, 5);
  fillOutlined(g, [[20, 18], [64, 18], [62, 23], [22, 23]], 0x3a3f4a);
  g.lineStyle(3, PAL.mustard, 1).beginPath().arc(38, 48, 11, 0.3, 2.6).strokePath(); // gold chain
}

function drawBread(g: G): void {
  g.fillStyle(0xc98a4b, 1).fillRoundedRect(3, 5, 42, 24, 12);
  g.lineStyle(3, INK, 1).strokeRoundedRect(3, 5, 42, 24, 12);
  g.lineStyle(3, 0xf4d9a6, 1).lineBetween(13, 11, 18, 20).lineBetween(22, 10, 27, 20).lineBetween(31, 10, 36, 19);
}

export function createPigeonTextures(scene: Phaser.Scene): void {
  bake(scene, PIGEON_TEX.boss, W, H, (g) => drawPigeon(g, true));
  bake(scene, PIGEON_TEX.pal, W, H, (g) => drawPigeon(g, false));
  bake(scene, PIGEON_TEX.bread, 48, 34, drawBread);
}

/** The pigeon mafia of one yard: on the lawn asking for bread, on the wire on guard, or gone. */
export class PigeonFx {
  private readonly birds: Phaser.GameObjects.Image[];
  private readonly bubble: Phaser.GameObjects.Container;
  private readonly bar: Phaser.GameObjects.Graphics;
  private visits = 0;
  private bombings = 0;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gang: PigeonGang,
    private readonly grid: GardenGrid,
    private readonly pegs: { pegX: number; pegY: number }[],
    private readonly onVisit: () => void,
  ) {
    this.birds = SPOTS.map((_, i) => scene.add.image(0, 0, i ? PIGEON_TEX.pal : PIGEON_TEX.boss).setOrigin(0.5, 0.97).setScale(i ? 0.85 : 1.1).setPosition(this.sky(i).x, this.sky(i).y));
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1).fillRoundedRect(-40, -30, 80, 60, 18).lineStyle(4, UI.ink, 1).strokeRoundedRect(-40, -30, 80, 60, 18);
    this.bar = scene.add.graphics();
    this.bubble = scene.add.container(0, 0, [g, scene.add.image(0, -6, PIGEON_TEX.bread), this.bar]).setDepth(AIR_DEPTH + 1).setVisible(false);
  }

  update(dt: number): void {
    this.time += dt;
    const { gang } = this;
    if (gang.visits !== this.visits) {
      this.visits = gang.visits;
      audio.play('bird');
      this.onVisit();
    }
    if (gang.bombings !== this.bombings) {
      this.bombings = gang.bombings;
      this.bomb();
    }
    const waiting = gang.phase === 'waiting';
    const boss = this.grid.cellCenter(gang.cell.col, gang.cell.row);
    this.birds.forEach((bird, i) => {
      const peg = this.pegs[i % this.pegs.length];
      const to = waiting ? { x: boss.x + SPOTS[i][0], y: boss.y + SPOTS[i][1] } : gang.phase === 'guarding' ? { x: peg.pegX + 32, y: peg.pegY + 2 } : this.sky(i);
      const k = 1 - Math.exp(-FLY_SPEED * dt);
      bird.setPosition(bird.x + (to.x - bird.x) * k, bird.y + (to.y - bird.y) * k);
      const landed = Math.hypot(to.x - bird.x, to.y - bird.y) < ARRIVED;
      // flapping in the air, nodding on the ground
      bird.setAngle(landed ? Math.max(0, Math.sin(this.time * 5 + i * 2)) * 7 : Math.sin(this.time * 30 + i) * 14);
      bird.setDepth(waiting && landed ? floorDepth(bird.x, to.y, 0.25) : AIR_DEPTH).setVisible(gang.phase !== 'away' || !landed);
    });
    this.bubble.setVisible(waiting).setPosition(boss.x + 46, boss.y + BUBBLE_Y + Math.sin(this.time * 4) * 3);
    if (!waiting) return;
    const left = gang.patience / PIGEON_PATIENCE;
    this.bar.clear().fillStyle(UI.ink, 0.2).fillRoundedRect(-BAR_W / 2, 14, BAR_W, 8, 4);
    this.bar.fillStyle(left < 0.35 ? PAL.coral : PAL.teal, 1).fillRoundedRect(-BAR_W / 2, 14, Math.max(8, BAR_W * left), 8, 4);
  }

  /** Where they come from and go to, out of the screen above the yard. */
  private sky(i: number): Point {
    return { x: this.grid.corner(this.grid.cols, 0).x + i * 60, y: VIEW.top - 150 };
  }

  /** What happens to laundry that nobody has paid for. */
  private bomb(): void {
    audio.play('splat');
    for (const { pegX, pegY } of this.pegs) {
      for (let k = 0; k < 4; k++) {
        const img = this.scene.add.image(pegX + Phaser.Math.Between(-60, 60), pegY - 260, TEX.dropping).setScale(1.4).setDepth(AIR_DEPTH).setVisible(false);
        this.scene.tweens.add({
          targets: img,
          x: pegX + Phaser.Math.Between(-24, 24),
          y: pegY + Phaser.Math.Between(16, 56),
          delay: k * 110,
          duration: 320,
          ease: 'Quad.easeIn',
          onStart: () => img.setVisible(true),
          onComplete: () => {
            img.setScale(1.9, 0.9);
            this.scene.tweens.add({ targets: img, alpha: 0, delay: 900, duration: 500, onComplete: () => img.destroy() });
          },
        });
      }
    }
  }
}
