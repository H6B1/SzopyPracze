import Phaser from 'phaser';
import { SNOWFLAKES } from '../config';
import { VIEW } from '../core/view';
import { TEX } from '../game/textures';
import type { Point } from '../scene/gardenGrid';

const SNOW_DEPTH = 1045; // over the yards, below the banners
const FALL = [60, 150] as const; // px/s
const DRIFT = 30; // px/s to the right
const SWAY = 22; // px

const { FloatBetween } = Phaser.Math;

/** The winter DLC: snow falls all match long, but not into a house that is open to the viewer. */
export class SnowFx {
  private readonly flakes: { img: Phaser.GameObjects.Image; x: number; y: number; fall: number; phase: number }[];
  private house: Phaser.Geom.Polygon | null = null;
  private time = 0;

  constructor(scene: Phaser.Scene) {
    this.flakes = Array.from({ length: SNOWFLAKES }, () => {
      const size = FloatBetween(0.3, 0.85);
      return {
        img: scene.add.image(0, 0, TEX.drop).setScale(size).setDepth(SNOW_DEPTH),
        x: FloatBetween(VIEW.left, VIEW.right),
        y: FloatBetween(VIEW.top, VIEW.bottom),
        fall: FloatBetween(...FALL) * (0.6 + size),
        phase: FloatBetween(0, Math.PI * 2),
      };
    });
  }

  /** No snow inside this outline. */
  keepOut(house: Point[]): void {
    this.house = new Phaser.Geom.Polygon(house.map((p) => new Phaser.Math.Vector2(p.x, p.y)));
  }

  update(dt: number): void {
    this.time += dt;
    for (const f of this.flakes) {
      f.y += f.fall * dt;
      f.x += DRIFT * dt;
      if (f.y > VIEW.bottom || f.y < VIEW.top - 10) f.y = VIEW.top - 10;
      if (f.x > VIEW.right || f.x < VIEW.left) f.x = FloatBetween(VIEW.left, VIEW.right);
      const x = f.x + Math.sin(this.time * 1.3 + f.phase) * SWAY;
      f.img.setPosition(x, f.y).setVisible(!this.house || !this.house.contains(x, f.y));
    }
  }
}
