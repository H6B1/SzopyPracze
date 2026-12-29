import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import type { Foam } from '../game/foam';
import { bake } from '../game/textures';
import { floorDepth } from '../scene/drawCoop';
import type { GardenGrid } from '../scene/gardenGrid';

const FOAM_TEX = { heap: 'foam-heap', bubble: 'foam-bubble' } as const;
const HEAP = { w: 176, h: 116 };
const FOOT = 38; // px the heap reaches in front of the middle of its cell
const DEPTH_OFFSET = 0.3; // in front of a raccoon standing in the same cell (0.2)
const HEIGHT = 0.82; // of the texture: the ears must stick out
const LINE = 0x9cc8e2;
const BUBBLE_EVERY = 0.16; // s
const BUBBLE_DEPTH = 903;

const { FloatBetween } = Phaser.Math;

/** A heap of foam: round blobs with a soft blue outline, shaded toward the bottom. */
function drawHeap(g: Phaser.GameObjects.Graphics): void {
  const blobs = [[34, 62, 26], [66, 40, 30], [104, 36, 30], [142, 60, 27], [24, 88, 22], [152, 88, 22], [58, 76, 32], [92, 70, 34], [122, 80, 30], [44, 94, 20], [90, 94, 21], [130, 94, 20]];
  for (const [x, y, r] of blobs) g.lineStyle(5, LINE, 1).strokeCircle(x, y, r);
  for (const [x, y, r] of blobs) g.fillStyle(0xf7fcff, 1).fillCircle(x, y, r);
  g.lineStyle(3, LINE, 0.6);
  for (const [x, y, r] of blobs.slice(4)) g.beginPath().arc(x, y, r * 0.72, 0.4, 2).strokePath();
  g.fillStyle(0xffffff, 1);
  for (const [x, y, r] of blobs.slice(0, 4)) g.fillCircle(x - r * 0.3, y - r * 0.35, r * 0.3);
  g.lineStyle(2, LINE, 0.9);
  for (const [x, y, r] of [[52, 54, 6], [86, 48, 8], [118, 60, 6], [74, 84, 7], [108, 90, 5]]) g.strokeCircle(x, y, r);
}

export function createFoamTextures(scene: Phaser.Scene): void {
  bake(scene, FOAM_TEX.heap, HEAP.w, HEAP.h, drawHeap);
  bake(scene, FOAM_TEX.bubble, 32, 32, (g) => {
    g.fillStyle(0xdff3ff, 0.45).fillCircle(16, 16, 13);
    g.lineStyle(2, 0x7fb9dc, 1).strokeCircle(16, 16, 13);
    g.fillStyle(0xffffff, 1).fillCircle(11, 11, 3.5);
  });
}

/** The foam party in one yard: a heap in every cell, as high as the model's foam, and bubbles rising from it. */
export class FoamFx {
  private readonly heaps: Phaser.GameObjects.Image[];
  private parties = 0;
  private time = 0;
  private bubbleLeft = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly foam: Foam,
    private readonly grid: GardenGrid,
    private readonly onParty: () => void,
  ) {
    this.heaps = foam.cells.map((c) => {
      const at = grid.cellCenter(c.col, c.row);
      return scene.add
        .image(at.x, at.y + FOOT, FOAM_TEX.heap)
        .setOrigin(0.5, 1)
        .setFlipX((c.col + c.row) % 2 === 1)
        .setDepth(floorDepth(at.x, at.y, DEPTH_OFFSET))
        .setVisible(false);
    });
  }

  update(dt: number): void {
    this.time += dt;
    if (this.foam.parties !== this.parties) {
      this.parties = this.foam.parties;
      audio.play('splash');
      this.onParty();
    }
    this.foam.cells.forEach(({ level }, i) => {
      const wobble = 1 + Math.sin(this.time * 2.4 + i * 1.7) * 0.025;
      this.heaps[i].setVisible(level > 0.02).setScale((0.7 + 0.3 * level) * wobble, (HEIGHT * Math.max(0.05, level)) / wobble);
    });
    this.bubbleLeft -= dt;
    if (this.bubbleLeft > 0) return;
    this.bubbleLeft = BUBBLE_EVERY;
    const full = this.foam.cells.filter((c) => c.level > 0.7);
    if (full.length === 0) return;
    const { col, row } = Phaser.Utils.Array.GetRandom(full);
    this.bubble(this.grid.cellCenter(col, row));
  }

  private bubble({ x, y }: { x: number; y: number }): void {
    const img = this.scene.add.image(x + FloatBetween(-40, 40), y - 60, FOAM_TEX.bubble).setScale(FloatBetween(0.4, 1.1)).setDepth(BUBBLE_DEPTH);
    this.scene.tweens.add({ targets: img, x: img.x + FloatBetween(-50, 50), y: y - FloatBetween(160, 300), duration: FloatBetween(1400, 2600), ease: 'Sine.easeOut', onComplete: () => img.destroy() });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1200, duration: 200 });
  }
}
