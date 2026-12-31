import Phaser from 'phaser';
import { bake, TEX } from '../game/textures';
import { LANE_Y } from '../scene/drawStreet';
import { ROAD_TOP_Y } from '../scene/layout';
import { BANK_W, SNOW_TEX } from './snowTextures';

const DEPTH = 1299; // on the road, below the cars
const TILE_W = 300;
const TILE_H = 74;
const STEP = 220; // the tiles overlap
const FROM = -2400; // wider than any screen shows
const TO = 4400;
const PILE_UP = 0.3; // alpha per second while it snows
const MELT = 0.2;
const WIPE = 6; // right behind the blade
const BANK_MELT = 0.12; // the bank by the curb stays longest

interface Tile {
  img: Phaser.GameObjects.Image;
  target: number;
  speed: number;
}

/** Snow lying on both lanes after a snowfall, until the plough shoves it off the lane by the sidewalk into a bank; the rest melts. */
export class RoadSnow {
  private readonly far: Tile[];
  private readonly near: Tile[];
  /** Snow shoved aside by the plough, along the sidewalk. */
  private readonly bank: Tile[];

  constructor(scene: Phaser.Scene) {
    bake(scene, TEX.roadSnow, TILE_W, TILE_H, (g) => {
      g.fillStyle(0xb9cbd9, 1).fillEllipse(150, 42, 296, 60);
      g.fillStyle(0xf4f9fc, 1).fillEllipse(150, 36, 292, 56).fillEllipse(70, 28, 110, 40).fillEllipse(220, 44, 130, 42);
      g.fillStyle(0xd3e0ea, 1).fillEllipse(105, 44, 60, 7).fillEllipse(200, 28, 46, 6).fillEllipse(160, 54, 36, 5);
    });
    const row = (y: number, shift: number): Tile[] => {
      const tiles: Tile[] = [];
      for (let x = FROM + shift; x < TO; x += STEP) tiles.push({ img: scene.add.image(x, y, TEX.roadSnow).setDepth(DEPTH).setAlpha(0), target: 0, speed: MELT });
      return tiles;
    };
    this.far = row(LANE_Y.far + 4, 0);
    this.near = row(LANE_Y.near - 4, STEP / 2);
    this.bank = [];
    for (let x = FROM; x < TO; x += BANK_W - 34) {
      this.bank.push({ img: scene.add.image(x, ROAD_TOP_Y + 8, SNOW_TEX.bank).setOrigin(0.5, 1).setDepth(DEPTH - 1).setScale(1, 0), target: 0, speed: MELT });
    }
  }

  pileUp(): void {
    for (const t of [...this.far, ...this.near]) Object.assign(t, { target: 1, speed: PILE_UP });
  }

  /** The blade has reached `x`, coming from the left. */
  wipe(x: number): void {
    for (const t of this.far) if (t.target && t.img.x < x) Object.assign(t, { target: 0, speed: WIPE });
    for (const t of this.bank) if (!t.target && t.img.x < x - 40) Object.assign(t, { target: 1, speed: WIPE });
  }

  /** The plough is gone: what it left melts. */
  melt(): void {
    for (const t of [...this.far, ...this.near]) if (t.target) Object.assign(t, { target: 0, speed: MELT });
    for (const t of this.bank) Object.assign(t, { target: 0, speed: BANK_MELT });
  }

  update(dt: number): void {
    const step = (from: number, { target, speed }: Tile) => (target > from ? Math.min(target, from + speed * dt) : Math.max(target, from - speed * dt));
    for (const t of [...this.far, ...this.near]) t.img.setAlpha(step(t.img.alpha, t));
    for (const t of this.bank) t.img.setScale(1, step(t.img.scaleY, t)); // grows and sinks: fading would show where the pieces overlap
  }
}
