import Phaser from 'phaser';
import type { GardenGrid } from '../scene/gardenGrid';
import { PAL } from '../scene/palette';
import { COOP_TEX } from './coopTextures';
import { isUrgent, nextTask, type NextTask, type Task, type TaskSource } from './tasks';

const TILE_ALPHA = 0.35;
const ARROW_SCALE = 1.2;
const ARROW_HOP = 16; // px
const ARROW_DEPTH = 950;

/**
 * Shows one player what can be done, the same way in both modes: an arrow in the player's color bounces over every
 * useful thing. The only colored tile is the one the raccoon stands on.
 */
export class Guide {
  /** The next thing to do (null: nothing right now). */
  next: NextTask | null = null;
  private readonly tile: Phaser.GameObjects.Graphics;
  private readonly arrows: Phaser.GameObjects.Image[] = [];
  private time = 0;

  /** `above`: the point over a thing where the arrow's tip hovers. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly source: TaskSource,
    private readonly player: number,
    private readonly grid: GardenGrid,
    private readonly color: number,
    private readonly above: (task: Task) => { x: number; y: number },
  ) {
    this.tile = scene.add.graphics().setDepth(0);
  }

  update(dt: number): void {
    this.time += dt;
    this.next = nextTask(this.source, this.player);

    const { col, row } = this.source.position(this.player);
    const corners = this.grid.cellCorners(col, row).map((p) => new Phaser.Math.Vector2(p.x, p.y));
    this.tile.clear().fillStyle(this.color, TILE_ALPHA).fillPoints(corners, true).lineStyle(4, this.color, 0.9).strokePoints(corners, true);

    const tasks = this.targets();
    while (this.arrows.length < tasks.length) {
      this.arrows.push(this.scene.add.image(0, 0, COOP_TEX.arrow).setOrigin(0.5, 1).setScale(ARROW_SCALE).setDepth(ARROW_DEPTH));
    }
    this.arrows.forEach((arrow, i) => {
      const task = tasks[i];
      arrow.setVisible(!!task);
      if (!task) return;
      const here = this.next?.ready && task.col === this.next.task.col && task.row === this.next.task.row;
      const at = this.above(task);
      const side = [-8, 8, -24, 24][this.player]; // the players' arrows over the same thing stay visible
      // over the thing in reach the arrow hops faster: now press the button
      const hop = Math.abs(Math.sin(this.time * (here ? 9 : 5) + this.player)) * ARROW_HOP;
      arrow.setTint(isUrgent(task) ? PAL.coral : this.color).setPosition(at.x + side, at.y - hop); // a warning looks different
    });
  }

  /** One arrow per place; a danger can't wait, so then only the way to stop it gets one. */
  private targets(): Task[] {
    if (this.next && isUrgent(this.next.task)) return [this.next.task];
    const seen = new Set<string>();
    return this.source.tasks(this.player).filter(({ col, row }) => {
      const key = `${col},${row}`;
      return !seen.has(key) && !!seen.add(key);
    });
  }
}
