import Phaser from 'phaser';
import { SMOG_ALPHA, SMOG_PUFFS } from '../config';
import { COVER_ALL, VIEW } from '../core/view';
import type { Point } from '../scene/gardenGrid';
import { FENCE_Y } from '../scene/layout';
import { DISASTER_TEX } from './disasterTextures';

const SMOG_DEPTH = 940; // over the yards, just below the guide's arrows: they must stay readable
const STREET_DEPTH = 1306; // the traffic drives above the yards' depths, so the street has its own layer
const SMOG = 0x2f2c26;
const PUFF_COLORS = [0x1d1b18, 0x3a362e, 0x4d483c];
const PUFF_R = 32; // radius of the puff texture
const PUFF_LIFE = [7, 13] as const; // s
const PUFF_SCALE = [4, 8] as const;
const PUFF_ALPHA = [0.25, 0.5] as const;
const DRIFT = [8, 26] as const; // px/s
const TRIES = 12; // looking for a place clear of the house

const { FloatBetween } = Phaser.Math;

interface Puff {
  img: Phaser.GameObjects.Image;
  age: number;
  life: number;
  speed: number;
  alpha: number;
}

/** The Cracow DLC: dark, dense smog over everything outdoors, all match long. */
export class SmogFx {
  private readonly puffs: Puff[];
  private readonly haze: Phaser.GameObjects.Graphics;

  /** `house`: outline of a house that is open to the viewer; there is no smog in it. */
  constructor(
    scene: Phaser.Scene,
    private house: Point[] | null,
  ) {
    const far = COVER_ALL / 2;
    const haze = (this.haze = scene.add.graphics().setDepth(SMOG_DEPTH).fillStyle(SMOG, SMOG_ALPHA));
    if (house) {
      // everything around the house: one outline that comes in from below, goes around the house and back
      const door = house[house.length - 1];
      const around = [{ x: -far, y: far }, { x: -far, y: -far }, { x: far, y: -far }, { x: far, y: far }, { x: door.x, y: far }, ...[...house].reverse(), door, { x: door.x, y: far }];
      haze.fillPoints(around.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
    } else haze.fillRect(-far, -far, COVER_ALL, COVER_ALL);
    scene.add.graphics().setDepth(STREET_DEPTH).fillStyle(SMOG, SMOG_ALPHA * 0.6).fillRect(-far, FENCE_Y, COVER_ALL, far);
    this.puffs = Array.from({ length: SMOG_PUFFS }, () => {
      const puff: Puff = { img: scene.add.image(0, 0, DISASTER_TEX.puff).setDepth(SMOG_DEPTH + 1), age: 0, life: 1, speed: 0, alpha: 0 };
      this.renew(puff);
      puff.age = FloatBetween(0, puff.life);
      return puff;
    });
  }

  /** There is no house any more: the smog gets there too. */
  coverHouse(): void {
    if (!this.house) return;
    this.house = null;
    const far = COVER_ALL / 2;
    this.haze.clear().fillStyle(SMOG, SMOG_ALPHA).fillRect(-far, -far, COVER_ALL, COVER_ALL);
  }

  update(dt: number): void {
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age >= p.life) this.renew(p);
      p.img.x += p.speed * dt;
      p.img.setAlpha(p.alpha * Math.sin((Math.PI * p.age) / p.life));
    }
  }

  /** The puff has gone: a new one comes up somewhere else. */
  private renew(p: Puff): void {
    p.age = 0;
    p.life = FloatBetween(...PUFF_LIFE);
    p.speed = FloatBetween(...DRIFT);
    p.alpha = FloatBetween(...PUFF_ALPHA);
    for (let i = 0; i < TRIES; i++) {
      const scale = FloatBetween(...PUFF_SCALE);
      const at = { x: FloatBetween(VIEW.left, VIEW.right), y: FloatBetween(VIEW.top, FENCE_Y) };
      p.img.setPosition(at.x, at.y).setScale(scale, scale * 0.6).setTint(Phaser.Utils.Array.GetRandom(PUFF_COLORS));
      if (this.isClear(at, scale * PUFF_R, p.speed * p.life)) return;
    }
    p.alpha = 0; // no luck: skip this one
  }

  /** Whether a puff at `at` stays out of the house while it drifts right by `drift`. */
  private isClear({ x, y }: Point, r: number, drift: number): boolean {
    if (!this.house) return true;
    const xs = this.house.map((p) => p.x);
    const top = Math.min(...this.house.map((p) => p.y));
    return x - r > Math.max(...xs) || x + r + drift < Math.min(...xs) || y + r * 0.6 < top;
  }
}
