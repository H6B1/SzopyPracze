import Phaser from 'phaser';
import type { GardenGrid } from '../scene/gardenGrid';
import { PAL } from '../scene/palette';
import { COOP_TEX } from './coopTextures';
import { nextTask, type NextTask, type Task, type TaskSource } from './tasks';
import type { CellPos } from './YardModel';

const LINE_W = 5;
const FILL_ALPHA = 0.2; // things that can be used
const STAND_ALPHA = 0.55; // the cell to go to
const PAW_ALPHA = 0.9;
const ARROW_SCALE = 1.2;
const ARROW_HOP = 16; // px
const ARROW_DEPTH = 950;
/** Paw print (on the cell to stand in): the pad and the toes, in cells from the middle: [dx, dy, width, height]. */
const PAW = [[0, 0.1, 0.24, 0.26], [-0.2, -0.1, 0.1, 0.17], [-0.07, -0.21, 0.1, 0.18], [0.08, -0.21, 0.1, 0.18], [0.21, -0.1, 0.1, 0.17]] as const;

/**
 * Shows one player what to do next, the same way in both modes: everything useful is outlined in the player's color,
 * an arrow bounces over the nearest of them, and a paw print marks the cell to stand in to use it.
 */
export class Guide {
  /** The next thing to do (null: nothing right now). */
  next: NextTask | null = null;
  private readonly floor: Phaser.GameObjects.Graphics;
  private readonly arrow: Phaser.GameObjects.Image;
  private time = 0;

  /** `above`: the point over a thing where the arrow's tip hovers. */
  constructor(
    scene: Phaser.Scene,
    private readonly source: TaskSource,
    private readonly player: number,
    private readonly grid: GardenGrid,
    private readonly color: number,
    private readonly above: (task: Task) => { x: number; y: number },
  ) {
    this.floor = scene.add.graphics().setDepth(0);
    this.arrow = scene.add.image(0, 0, COOP_TEX.arrow).setOrigin(0.5, 1).setTint(color).setScale(ARROW_SCALE).setDepth(ARROW_DEPTH).setVisible(false);
  }

  update(dt: number): void {
    this.time += dt;
    this.next = nextTask(this.source, this.player);
    const g = this.floor.clear();
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 5);
    const corners = (c: CellPos) => this.grid.cellCorners(c.col, c.row).map((p) => new Phaser.Math.Vector2(p.x, p.y));

    for (const task of this.source.tasks(this.player)) {
      const pts = corners(task);
      g.fillStyle(this.color, pulse * FILL_ALPHA).fillPoints(pts, true);
      g.lineStyle(LINE_W + 4, PAL.outline, pulse * 0.6).strokePoints(pts, true);
      g.lineStyle(LINE_W, this.color, pulse).strokePoints(pts, true);
    }
    if (this.next && !this.next.ready) {
      const { stand } = this.next;
      g.fillStyle(this.color, pulse * STAND_ALPHA).fillPoints(corners(stand), true);
      this.drawPaw(g, stand);
    }
    g.lineStyle(4, this.color, 0.9).strokePoints(corners(this.source.position(this.player)), true);

    this.arrow.setVisible(!!this.next);
    if (!this.next) return;
    // on the spot the arrow hops faster: now press the button
    this.arrow.setTint(this.next.task.kind === 'cover' ? PAL.coral : this.color); // a warning looks different
    const at = this.above(this.next.task);
    const side = this.player === 0 ? -8 : 8; // two players' arrows over the same thing stay visible
    const hop = Math.abs(Math.sin(this.time * (this.next.ready ? 9 : 5) + this.player)) * ARROW_HOP;
    this.arrow.setPosition(at.x + side, at.y - hop);
  }

  private drawPaw(g: Phaser.GameObjects.Graphics, { col, row }: CellPos): void {
    g.fillStyle(PAL.outline, PAW_ALPHA * 0.75);
    for (const [dx, dy, w, h] of PAW) {
      const ring = Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * Math.PI * 2;
        const p = this.grid.corner(col + 0.5 + dx + (Math.cos(a) * w) / 2, row + 0.5 + dy + (Math.sin(a) * h) / 2);
        return new Phaser.Math.Vector2(p.x, p.y);
      });
      g.fillPoints(ring, true);
    }
  }
}
