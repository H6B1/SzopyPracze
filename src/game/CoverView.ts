import Phaser from 'phaser';
import { PAL, shade } from '../scene/palette';
import type { LineCoverAnchor } from '../scene/drawYard';
import { bake, fillOutlined } from './textures';

const ROOF_H = 34; // the sloping top
const FRILL_H = 16; // the scalloped front edge
const LEAN = 22; // the back edge is shifted right, like everything going into the depth
const OVERHANG = 16; // px past each pole
const STRIPE = 36;
const UNROLL_MS = 380;
const CREAM = 0xfbf3dc;

/** The striped awning over a drying line: unrolls from the pole with the crank and rolls back when its time is up. */
export class CoverView {
  private readonly img: Phaser.GameObjects.Image;
  private out = false;

  constructor(
    private readonly scene: Phaser.Scene,
    { x0, x1, y }: LineCoverAnchor,
    depth: number,
  ) {
    const w = Math.round(x1 - x0 + 2 * OVERHANG);
    const key = `line-cover-${w}`;
    bake(scene, key, w + LEAN + 4, ROOF_H + FRILL_H + 6, (g) => drawAwning(g, w));
    this.img = scene.add
      .image(x1 + OVERHANG + LEAN, y + 4, key)
      .setOrigin(1, 1)
      .setScale(0, 1)
      .setVisible(false)
      .setDepth(depth);
  }

  update(covered: boolean): void {
    if (covered === this.out) return;
    this.out = covered;
    this.scene.tweens.killTweensOf(this.img);
    this.img.setVisible(true);
    this.scene.tweens.add({
      targets: this.img,
      scaleX: covered ? 1 : 0,
      duration: UNROLL_MS,
      ease: covered ? 'Back.easeOut' : 'Sine.easeIn',
      onComplete: () => this.img.setVisible(this.out),
    });
  }
}

function drawAwning(g: Phaser.GameObjects.Graphics, w: number): void {
  const n = Math.round(w / STRIPE);
  const sw = w / n;
  const top = 2;
  const edge = top + ROOF_H;
  for (let i = 0; i < n; i++) {
    const x = 2 + i * sw;
    const color = i % 2 ? CREAM : PAL.coral;
    fillOutlined(g, [[x, edge], [x + sw, edge], [x + sw + LEAN - 2, top], [x + LEAN - 2, top]], color, 2);
    // a round scallop hanging from the front edge
    const scallop = Array.from({ length: 9 }, (_, k) => {
      const a = (k / 8) * Math.PI;
      return [x + sw / 2 + (Math.cos(a) * sw) / 2, edge + Math.sin(a) * FRILL_H];
    });
    fillOutlined(g, scallop, shade(color, 0.88), 2);
  }
  g.lineStyle(4, PAL.outline, 1).strokePoints([[2, edge], [w + 2, edge], [w + LEAN, top], [LEAN, top]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
}
