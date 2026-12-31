import Phaser from 'phaser';
import { CHAIN } from '../config';
import { VIEW } from '../core/view';
import type { Actor, ChainYard, ChainYardEvent, LawnCell } from '../game/chain/ChainYard';
import { TEX } from '../game/textures';
import type { GardenGrid, Point } from '../scene/gardenGrid';
import { PAL } from '../scene/palette';
import { CHAIN_TEX, DECAL } from './chainTextures';

const DECAL_DEPTH = -0.5; // on the lawn, under the player's tile and everything that stands
const SMOKE_DEPTH = -0.6; // over the crater, which is part of the static picture
const AIR_DEPTH = 1035;
const FX_DEPTH = 960;
const SKY_DEPTH = 1041;
const HEAD = 118; // px from a raccoon's feet to above its head
const GRASS_ALPHA = 0.97;
const GRASS_OVER_PLAYER = 0.68; // the raccoon stays findable
const RAIN_DROPS = 150;

const DECALS: Partial<Record<LawnCell['state'], string>> = { hole: CHAIN_TEX.hole, manure: CHAIN_TEX.manure, seeds: CHAIN_TEX.seeds, wet: CHAIN_TEX.wet, tall: CHAIN_TEX.wet };

const { FloatBetween } = Phaser.Math;

interface CellView {
  decal: Phaser.GameObjects.Image;
  puddle: Phaser.GameObjects.Image;
  grass: Phaser.GameObjects.Image;
}

/** A burst of small round bits (soil, seeds, splashes) that falls and fades. */
function burst(scene: Phaser.Scene, at: Point, color: number, count = 7): void {
  for (let i = 0; i < count; i++) {
    const bit = scene.add.circle(at.x + FloatBetween(-18, 18), at.y, FloatBetween(3, 7), color).setDepth(FX_DEPTH);
    scene.tweens.add({ targets: bit, x: bit.x + FloatBetween(-40, 40), y: at.y - FloatBetween(20, 70), duration: FloatBetween(180, 300), ease: 'Sine.easeOut', yoyo: true, onComplete: () => bit.destroy() });
    scene.tweens.add({ targets: bit, alpha: 0, delay: 300, duration: 250 });
  }
}

/** The crater smokes on until the match ends. */
function addCraterSmoke(scene: Phaser.Scene, at: Point): void {
  for (let i = 0; i < 6; i++) {
    const x = at.x + ((i % 3) - 1) * 70;
    const puff = scene.add.circle(x, at.y, 14, 0x6d6a66, 0.55).setDepth(SMOKE_DEPTH);
    scene.tweens.add({ targets: puff, x: x + 40, y: at.y - 130, scale: 2.6, alpha: 0, duration: 2600, delay: i * 430, repeat: -1 });
  }
}

/** The house blows up: a flash, then clouds and bits of it flying everywhere. */
function explode(scene: Phaser.Scene, at: Point): void {
  const flash = scene.add.circle(at.x, at.y, 60, 0xffe39a, 0.95).setDepth(FX_DEPTH + 2);
  scene.tweens.add({ targets: flash, scale: 4, alpha: 0, duration: 500, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
  for (let i = 0; i < 14; i++) {
    const cloud = scene.add.circle(at.x + FloatBetween(-90, 90), at.y + FloatBetween(-50, 40), FloatBetween(26, 52), [0x8d8a85, 0xb5b0a6, 0xff8a3c][i % 3], 0.9).setDepth(FX_DEPTH + 1);
    scene.tweens.add({ targets: cloud, x: cloud.x + FloatBetween(-120, 120), y: cloud.y - FloatBetween(40, 180), scale: 1.8, alpha: 0, delay: i * 30, duration: FloatBetween(900, 1500), onComplete: () => cloud.destroy() });
  }
  for (let i = 0; i < 16; i++) {
    const bit = scene.add.image(at.x, at.y, CHAIN_TEX.debris).setDepth(FX_DEPTH + 3).setScale(FloatBetween(0.6, 1.3));
    scene.tweens.add({ targets: bit, x: at.x + FloatBetween(-260, 260), angle: FloatBetween(-500, 500), duration: 900 });
    scene.tweens.add({ targets: bit, y: at.y - FloatBetween(80, 280), duration: 450, ease: 'Quad.easeOut', yoyo: true });
    scene.tweens.add({ targets: bit, alpha: 0, delay: 700, duration: 300, onComplete: () => bit.destroy() });
  }
}

/** Everything of a chain reaction on one lawn, drawn from its ChainYard. All of it goes with `destroy`. */
export class ChainFx {
  private readonly cells: CellView[];
  private readonly actors = new Map<number, Phaser.GameObjects.Image>();
  private readonly clods: Phaser.GameObjects.Image[] = [];
  private readonly debris: Phaser.GameObjects.Image[] = [];
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private readonly beam: Phaser.GameObjects.Graphics;
  private mark: Phaser.GameObjects.Graphics | null = null;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly yard: ChainYard,
    private readonly grid: GardenGrid,
    /** The spot on the house the UFO shoots at. */
    private readonly house: Point,
    /** Where the crater smokes afterwards. */
    private readonly crater: Point,
  ) {
    this.cells = yard.cells.map((c) => {
      const at = this.at(c.col, c.row);
      return {
        decal: scene.add.image(at.x, at.y, CHAIN_TEX.hole).setDepth(DECAL_DEPTH).setVisible(false),
        puddle: scene.add.image(at.x, at.y, TEX.puddle).setDisplaySize(DECAL.w * 0.62, DECAL.h * 0.55).setDepth(DECAL_DEPTH + 0.01).setVisible(false),
        grass: scene.add.image(at.x, at.y + 32, CHAIN_TEX.grass).setOrigin(0.5, 1).setDepth(at.y + 0.6).setVisible(false),
      };
    });
    this.beam = scene.add.graphics().setDepth(AIR_DEPTH - 1);
  }

  update(dt: number, players: Point[]): void {
    this.time += dt;
    this.drawCells(players);
    this.drawActors();
    this.pool(this.clods, this.yard.throws.length, CHAIN_TEX.clod, FX_DEPTH).forEach((img, i) => {
      const { from, cell, t } = this.yard.throws[i];
      const a = this.at(from.x, from.y);
      const b = this.at(cell.col, cell.row);
      img.setPosition(a.x + (b.x - a.x) * t, a.y - 80 + (b.y - a.y + 80) * t - Math.sin(t * Math.PI) * 120).setAngle(t * 400);
    });
    this.pool(this.debris, this.yard.debris.length, CHAIN_TEX.debris, 0).forEach((img, i) => {
      const { cell, left } = this.yard.debris[i];
      const at = this.at(cell.col, cell.row);
      const falling = Math.max(0, left - (CHAIN.house.debrisTime - 0.4)) / 0.4;
      img.setPosition(at.x, at.y - falling * 220).setDepth(at.y - 1).setAlpha(Math.min(1, left));
    });
    const dazed = this.yard.dazed;
    this.pool(this.stars, dazed.length * 3, CHAIN_TEX.star, FX_DEPTH).forEach((img, i) => {
      const at = this.at(dazed[Math.floor(i / 3)].col, dazed[Math.floor(i / 3)].row);
      const a = this.time * 6 + (i % 3) * 2.1;
      img.setPosition(at.x + Math.cos(a) * 30, at.y - HEAD + Math.sin(a) * 9);
    });
    this.mark?.setScale(1 + 0.14 * Math.sin(this.time * 14));
  }

  show(e: ChainYardEvent): void {
    if (e.kind === 'laser') return this.fire();
    if (e.kind === 'mark') {
      this.mark = this.scene.add.graphics().setPosition(this.house.x, this.house.y).setDepth(AIR_DEPTH + 1);
      this.mark.lineStyle(7, PAL.coral, 1).strokeCircle(0, 0, 40).strokeCircle(0, 0, 18);
      this.mark.lineBetween(-56, 0, -26, 0).lineBetween(26, 0, 56, 0).lineBetween(0, -56, 0, -26).lineBetween(0, 26, 0, 56);
      return;
    }
    const at = this.at(e.x, e.y);
    if (e.kind === 'dig') burst(this.scene, at, 0x8a5a36);
    else if (e.kind === 'splat') burst(this.scene, at, 0x6b4526);
    else if (e.kind === 'sow') burst(this.scene, at, 0xf6d55c, 5);
    else if (e.kind === 'grow') burst(this.scene, at, 0x86b83c, 4);
    else if (e.kind === 'chomp') burst(this.scene, at, 0x6fae3c, 4);
    else if (e.kind === 'debris') this.scene.time.delayedCall(400, () => burst(this.scene, at, PAL.wood, 4));
    else if (e.kind === 'beam') burst(this.scene, at, 0xbdf3ff, 8);
  }

  destroy(): void {
    this.cells.forEach((c) => Object.values(c).forEach((img) => img.destroy()));
    [...this.actors.values(), ...this.clods, ...this.debris, ...this.stars, this.beam].forEach((o) => o.destroy());
    this.actors.clear();
    this.mark?.destroy();
  }

  private at(x: number, y: number): Point {
    return this.grid.corner(x + 0.5, y + 0.5);
  }

  private drawCells(players: Point[]): void {
    this.yard.cells.forEach((c, i) => {
      const view = this.cells[i];
      const texture = DECALS[c.state];
      view.decal.setVisible(!!texture);
      if (texture) view.decal.setTexture(texture);
      view.puddle.setVisible(c.puddle);
      // about to shoot up: short shoots that stretch to the full height
      const tall = c.state === 'tall';
      view.grass.setVisible(tall);
      if (!tall) {
        view.grass.setScale(1, 0.15);
        return;
      }
      if (view.grass.scaleY < 1) view.grass.scaleY = Math.min(1, view.grass.scaleY + 0.05);
      const base = this.at(c.col, c.row);
      const over = players.some((p) => Math.abs(p.x - base.x) < 50 && Math.abs(p.y - base.y) < 20);
      view.grass.setAlpha(over ? GRASS_OVER_PLAYER : GRASS_ALPHA).setAngle(Math.sin(this.time * 2 + c.col + c.row * 2) * 1.5);
    });
  }

  private drawActors(): void {
    this.beam.clear();
    const alive = new Set<number>();
    for (const a of this.yard.actors) {
      alive.add(a.id);
      let img = this.actors.get(a.id);
      if (!img) {
        img = this.scene.add.image(0, 0, this.texture(a)).setOrigin(0.5, a.kind === 'ufo' ? 0.5 : 0.92);
        this.actors.set(a.id, img);
      }
      const at = this.at(a.x, a.y);
      const walking = a.x !== a.to.x || a.y !== a.to.y;
      // hopping while running, shaking while busy
      const hop = a.kind === 'ufo' ? Math.sin(this.time * 4) * 6 : walking ? Math.abs(Math.sin(this.time * (a.kind === 'cow' ? 7 : 13) + a.id)) * 9 : 0;
      const shake = a.mode === 'work' ? Math.sin(this.time * (a.kind === 'cow' ? 9 : 30) + a.id) * (a.kind === 'cow' ? 4 : 8) : 0;
      img.setPosition(at.x, at.y - a.alt - hop).setFlipX(a.face < 0).setAngle(a.mode === 'beamed' ? this.time * 140 : shake);
      // a cow stands out of the grass it is eating
      img.setDepth(a.alt > 0 ? AIR_DEPTH : at.y + (a.kind === 'cow' ? 0.7 : 0.3));
      if (a.mode === 'beamed') {
        this.beam.fillStyle(0xbdf3ff, 0.45);
        this.beam.fillPoints([[-30, -a.alt - 150], [30, -a.alt - 150], [75, 20], [-75, 20]].map(([dx, dy]) => new Phaser.Math.Vector2(at.x + dx, Math.min(at.y + dy, at.y + 20))), true);
      }
    }
    for (const [id, img] of this.actors) {
      if (alive.has(id)) continue;
      img.destroy();
      this.actors.delete(id);
    }
  }

  private texture(a: Actor): string {
    if (a.kind === 'dog') return CHAIN_TEX.dog(a.look);
    if (a.kind === 'cow') return CHAIN_TEX.cow(a.look);
    return CHAIN_TEX[a.kind];
  }

  private fire(): void {
    this.mark?.destroy();
    this.mark = null;
    const ufo = this.yard.actors.find((a) => a.kind === 'ufo');
    const from = ufo ? { x: this.at(ufo.x, ufo.y).x, y: this.at(ufo.x, ufo.y).y - ufo.alt + 40 } : { x: this.house.x, y: this.house.y - 200 };
    const laser = this.scene.add.graphics().setDepth(AIR_DEPTH + 2);
    for (const [w, color] of [[16, 0xff5a3c], [7, 0xffe39a]]) laser.lineStyle(w, color, 1).lineBetween(from.x, from.y, this.house.x, this.house.y);
    this.scene.tweens.add({ targets: laser, alpha: 0, delay: 250, duration: 300, onComplete: () => laser.destroy() });
    explode(this.scene, this.house);
    addCraterSmoke(this.scene, this.crater);
  }

  /** Keeps `count` images of a texture around. */
  private pool(images: Phaser.GameObjects.Image[], count: number, texture: string, depth: number): Phaser.GameObjects.Image[] {
    while (images.length > count) images.pop()!.destroy();
    while (images.length < count) images.push(this.scene.add.image(0, 0, texture).setDepth(depth));
    return images;
  }
}

/** The downpour over the whole screen: the sky darkens and it pours. Fades in and out. */
export class DownpourFx {
  private readonly shade: Phaser.GameObjects.Rectangle;
  private readonly drops: Phaser.GameObjects.Image[];
  private strength = 0;
  on = false;

  constructor(scene: Phaser.Scene) {
    this.shade = scene.add.rectangle(VIEW.left, VIEW.top, 10, 10, 0x1f3047).setOrigin(0).setDepth(SKY_DEPTH).setVisible(false);
    this.drops = Array.from({ length: RAIN_DROPS }, () =>
      scene.add.image(FloatBetween(VIEW.left, VIEW.right), FloatBetween(VIEW.top, VIEW.bottom), TEX.drop).setTint(0xb8ddf5).setScale(0.35, 1.9).setAngle(8).setDepth(SKY_DEPTH + 1).setVisible(false),
    );
  }

  update(dt: number): void {
    const before = this.strength;
    this.strength = Phaser.Math.Clamp(this.strength + (this.on ? dt : -dt), 0, 1);
    if (this.strength === 0 && before === 0) return;
    const visible = this.strength > 0;
    this.shade.setPosition(VIEW.left, VIEW.top).setSize(VIEW.right - VIEW.left, VIEW.bottom - VIEW.top).setAlpha(this.strength * 0.38).setVisible(visible);
    for (const d of this.drops) {
      d.y += 1300 * dt;
      d.x -= 180 * dt;
      if (d.y > VIEW.bottom || d.x < VIEW.left) d.setPosition(FloatBetween(VIEW.left, VIEW.right + 150), VIEW.top - 20);
      d.setAlpha(this.strength * 0.8).setVisible(visible);
    }
  }
}
