import Phaser from 'phaser';
import { COVER_ALL, VIEW } from '../core/view';
import { BALL_FLIGHT_TIME, BIRD_CROSS_TIME, SLOW_VEHICLE, TRAFFIC_CROSS_TIME } from '../config';
import { audio } from '../audio/AudioEngine';
import type { Obstacle } from '../game/ObstacleScheduler';
import type { TrafficCar } from '../game/Traffic';
import { TEX } from '../game/textures';
import { BUS_W, PLOUGH_BEACON, PLOUGH_BLADE_DX, vehicleOriginY, VEHICLES, vehicleTexture } from '../game/vehicles';
import type { YardAnchors } from '../scene/drawYard';
import { LANE_Y } from '../scene/drawStreet';
import { LOOK } from '../scene/season';
import { RoadSnow } from './RoadSnow';
import { SNOW_TEX, WAVE_FRAMES } from './snowTextures';
import { SchoolBus, type KidSpot } from './SchoolBus';
import { FENCE_Y, YARD_SHEAR, YARD_WIDTH } from '../scene/layout';

const OFFSCREEN = 170; // px past the edge of the screen where crossing things start and end (half of the longest vehicle)
const CAR_DEPTH = 1300; // above the front fence, below the touch pads
const SKY_DEPTH = 1000; // bird, ball, splashes: above the yards
const RAIN_DEPTH = 1050;
const MUD = 0x7a5a3a;
const BIRD_Y = 400;
const DROPPING_FALL_TIME = 0.6; // s for a bird dropping to fall onto the line
const RAIN_DARKNESS = 0.18;
const SNOW_DARKNESS = 0.08;
const DROPS = { rain: 70, snow: 120 }; // falling over each yard; the snowfall must stand out from the flakes of winter
const SNOW = 0xffffff;
const CLOD_EVERY = 0.07; // s between the clods of snow flying off the plough
const CLOD_TIME = 0.55; // s a clod flies
const CLODS_PER_SLOT = 3;
const WAVE_FRAME_TIME = 0.09;
const BEACON = 0xffb020;
const KIDS = 3; // little raccoons getting off the school bus
const BUS_PAD_CLEARANCE = 340; // distance of a bus stop beside the outer pads from their center
const KID_SPREAD = 120; // px between a kicking kid and a kid just playing next to it
const PUDDLE_WATER = 0x6f9fc0;
const PUDDLE_FADE = 0.6; // alpha per second while puddles form or dry up

/** What the game does when an effect actually reaches a yard; returns the hit line slots. */
export interface ObstacleHits {
  hasPuddle(yard: number): boolean;
  carSplash(yard: number): number[];
  /** The snow thrown by the plough comes down in the yard. */
  ploughSnow(yard: number): void;
  birdAim(yard: number): number;
  /** Whether something hangs in the slot (the dropping stops on it instead of falling to the lawn). */
  slotTaken(yard: number, slot: number): boolean;
  birdHit(yard: number, slot: number): boolean;
  covered(yard: number): boolean;
  ballHit(yard: number): number | null;
  /** Whether a raccoon stands outside the gate of the yard: the kids are afraid to kick. */
  guarded(yard: number): boolean;
  kidsScared(yard: number): void;
  /** The kids have kicked the ball; too late to stop it. */
  kidsKicked(yard: number): void;
}

/** Something crossing the screen that hits yards as it passes over them. */
interface Crossing {
  img: Phaser.GameObjects.Image;
  speed: number; // px/s
  dir: 1 | -1; // 1: driving/flying right, -1: left
  pending: number[]; // yards not reached yet (only for dir 1)
  reachX: (yard: number) => number; // x where a yard counts as reached
  onReach: (yard: number) => void;
  update?: (dt: number) => void;
  onGone?: () => void;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
}

/** Visuals of the obstacles (car, bird, ball, rain); the hits themselves are applied through `ObstacleHits`. */
export class ObstacleFx {
  private readonly crossings: Crossing[] = [];
  /** Rain puddle on the road in front of each yard (visible while the yard has one). */
  private readonly puddles: Phaser.GameObjects.Image[];
  private readonly darkness: Phaser.GameObjects.Rectangle;
  private readonly rainGfx: Phaser.GameObjects.Graphics;
  private rain: { drops: RainDrop[]; ranges: [number, number][] } | null = null;
  private bus: SchoolBus | null = null;
  private readonly roadSnow: RoadSnow | null;
  private readonly droppings: { img: Phaser.GameObjects.Image; from: { x: number; y: number }; to: { x: number; y: number }; t: number; yard: number; slot: number }[] = [];
  /** The coming ball is kicked by the kids of the school bus (otherwise thrown directly, if a bus is still busy). */
  private ballByBus = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly yards: YardAnchors[],
    private readonly hits: ObstacleHits,
    /** Snow stays on the road until a plough comes (winter). */
    ploughs: boolean,
  ) {
    this.roadSnow = ploughs ? new RoadSnow(scene) : null;
    this.darkness = scene.add.rectangle(0, 0, COVER_ALL, COVER_ALL, 0x1d2a3a, 1).setAlpha(0).setDepth(RAIN_DEPTH - 1);
    this.rainGfx = scene.add.graphics().setDepth(RAIN_DEPTH);
    // puddles lie on the road right in front of the houses
    this.puddles = yards.map((y) => scene.add.image(y.houseX, LANE_Y.far + 14, TEX.puddle).setDepth(CAR_DEPTH - 1).setAlpha(0));
  }

  private yardCenterX(i: number): number {
    const grid = this.yards[i].grid;
    return grid.corner(grid.cols / 2, grid.rows / 2).x;
  }

  private slotPoint(yard: number, slot: number): { x: number; y: number } {
    const s = this.yards[yard].lineSlots[slot];
    return { x: s.pegX, y: s.pegY + 30 };
  }

  /** The school bus stands in the street: no traffic meanwhile. */
  get roadBlocked(): boolean {
    return this.bus !== null;
  }

  warn(o: Obstacle, targets: number[]): void {
    if (o.type === 'ball') {
      this.ballByBus = this.bus === null;
      if (this.ballByBus) {
        const spots = this.kidSpots(targets);
        this.bus = new SchoolBus(this.scene, spots, (yard) => this.kick(yard), this.busStopX(spots));
      }
    }
    if (o.type === 'rain') this.scene.tweens.add({ targets: this.darkness, alpha: LOOK.snow ? SNOW_DARKNESS : RAIN_DARKNESS, duration: 1500 });
  }

  start(o: Obstacle, targets: number[]): void {
    switch (o.type) {
      case 'bird':
        return this.startBird(targets);
      case 'ball':
        if (!this.ballByBus) targets.forEach((t) => this.kick(t));
        this.ballByBus = false;
        return;
      case 'rain':
        this.roadSnow?.pileUp();
        return this.startRain(targets);
      default:
        return; // wind is drawn by effects/Wind
    }
  }

  end(o: Obstacle): void {
    if (o.type === 'rain') {
      this.rain = null;
      this.rainGfx.clear();
      this.scene.tweens.add({ targets: this.darkness, alpha: 0, duration: 1500 });
    }
  }

  private cross(
    texture: string,
    y: number,
    depth: number,
    time: number,
    targets: number[],
    onReach: (yard: number) => void,
    dir: 1 | -1 = 1,
  ): Crossing {
    const img = this.scene.add.image(dir === 1 ? VIEW.left - OFFSCREEN : VIEW.right + OFFSCREEN, y, texture).setDepth(depth);
    const c: Crossing = {
      img,
      dir,
      speed: (VIEW.right - VIEW.left + 2 * OFFSCREEN) / time,
      pending: [...targets].sort((a, b) => this.yardCenterX(a) - this.yardCenterX(b)),
      reachX: (yard) => this.yardCenterX(yard),
      onReach,
    };
    this.crossings.push(c);
    return c;
  }

  /** A street car; in the lane next to the sidewalk it splashes every yard that has a rain puddle in front. */
  addCar({ lane, vehicle }: TrafficCar): void {
    const texture = vehicleTexture(vehicle);
    const originY = vehicleOriginY(vehicle);
    const all = this.yards.map((_, i) => i);
    if (lane === 'near') {
      // driving left, closer to the viewer: never reaches the puddles
      this.cross(texture, LANE_Y.near, CAR_DEPTH + 2, TRAFFIC_CROSS_TIME.near, [], () => {}, -1).img.setOrigin(0.5, originY).setFlipX(true);
      return;
    }
    if (all.some((i) => this.hits.hasPuddle(i))) audio.play('carHorn');
    const time = TRAFFIC_CROSS_TIME.far * (VEHICLES[vehicle].slow ? SLOW_VEHICLE : 1);
    const car = this.cross(texture, LANE_Y.far, CAR_DEPTH, time, all, (yard) => {
      if (!this.hits.hasPuddle(yard)) return;
      const puddle = this.puddles[yard];
      audio.play('splash');
      for (let k = 0; k < 8; k++) {
        this.splash(puddle.x, LANE_Y.far, { x: puddle.x + Phaser.Math.Between(-120, 120), y: LANE_Y.far - Phaser.Math.Between(40, 140) }, PUDDLE_WATER, 0);
      }
      for (const slot of this.hits.carSplash(yard)) this.splash(car.img.x, FENCE_Y, this.slotPoint(yard, slot), MUD, 14);
    });
    car.img.setOrigin(0.5, originY);
    car.reachX = (yard) => this.puddles[yard].x; // splashes when it drives through the puddle
  }

  /** The snow plough clears the lane by the sidewalk and throws the snow over the fences, into every yard it passes. */
  addPlough(): void {
    audio.play('plough');
    const all = this.yards.map((_, i) => i);
    const plough = this.cross(vehicleTexture('snowPlough'), LANE_Y.far, CAR_DEPTH, TRAFFIC_CROSS_TIME.far * SLOW_VEHICLE, all, (yard) => {
      audio.play('snowThrow');
      const covered = this.hits.covered(yard);
      this.yards[yard].lineSlots.forEach((s, slot) => {
        const to = covered ? { x: s.pegX, y: s.pegY - 14 } : this.slotPoint(yard, slot);
        for (let k = 0; k < CLODS_PER_SLOT; k++) {
          this.throwClod(this.bladeTop(plough.img), { x: to.x + Phaser.Math.Between(-26, 26), y: to.y + Phaser.Math.Between(-16, 16) }, 130, 1.3);
        }
      });
      this.scene.time.delayedCall(CLOD_TIME * 1000, () => this.hits.ploughSnow(yard)); // when the clods come down
    });
    plough.img.setOrigin(0.5, vehicleOriginY('snowPlough'));
    plough.reachX = (yard) => this.slotPoint(yard, 1).x - PLOUGH_BLADE_DX;
    const beacon = this.scene.add.image(0, 0, TEX.drop).setTint(BEACON).setScale(2.2).setDepth(CAR_DEPTH + 1);
    const wave = this.scene.add.image(0, 0, SNOW_TEX.wave(0)).setOrigin(0.93, 0.97).setDepth(CAR_DEPTH - 0.5); // thrown to the far side: behind the plough
    let time = 0;
    let clods = 0;
    plough.update = (dt) => {
      const { x, y } = plough.img;
      time += dt;
      beacon.setPosition(x + PLOUGH_BEACON.x, y + PLOUGH_BEACON.y).setAlpha(time % 0.4 < 0.2 ? 0.9 : 0.15);
      const blade = x + PLOUGH_BLADE_DX;
      this.roadSnow?.wipe(blade);
      wave
        .setTexture(SNOW_TEX.wave(Math.floor(time / WAVE_FRAME_TIME) % WAVE_FRAMES))
        .setPosition(blade + 14, y + 6)
        .setScale(1, 1 + Math.sin(time * 14) * 0.05);
      for (clods += dt; clods >= CLOD_EVERY; clods -= CLOD_EVERY) {
        const from = this.bladeTop(plough.img);
        this.throwClod(from, { x: from.x + Phaser.Math.Between(-150, 60), y: FENCE_Y + Phaser.Math.Between(-70, 20) }, Phaser.Math.Between(50, 120), Phaser.Math.FloatBetween(0.5, 1));
      }
    };
    plough.onGone = () => {
      beacon.destroy();
      wave.destroy();
      this.roadSnow?.melt();
    };
  }

  /** The crest of the snow wave, where the clods come off. */
  private bladeTop(plough: Phaser.GameObjects.Image): { x: number; y: number } {
    return { x: plough.x + PLOUGH_BLADE_DX - 110, y: plough.y - 130 };
  }

  /** A clod of snow flying in an arc (`height` px over the straight line) and bursting where it lands. */
  private throwClod(from: { x: number; y: number }, to: { x: number; y: number }, height: number, scale: number): void {
    const img = this.scene.add.image(from.x, from.y, SNOW_TEX.clod).setDepth(SKY_DEPTH).setScale(scale);
    const flight = { t: 0 };
    this.scene.tweens.add({
      targets: flight,
      t: 1,
      duration: CLOD_TIME * 1000 * Phaser.Math.FloatBetween(0.85, 1.1),
      onUpdate: () => {
        img.x = from.x + (to.x - from.x) * flight.t;
        img.y = from.y + (to.y - from.y) * flight.t - Math.sin(Math.PI * flight.t) * height;
        img.angle = flight.t * 200;
      },
      onComplete: () => {
        this.scene.tweens.add({ targets: img, scaleX: scale * 1.7, scaleY: scale * 0.5, angle: 0, alpha: 0, duration: 450, onComplete: () => img.destroy() });
        for (let k = 0; k < 3; k++) this.splash(to.x, to.y, { x: to.x + Phaser.Math.Between(-34, 34), y: to.y + Phaser.Math.Between(-30, 10) }, SNOW, 0, 'flake');
      },
    });
  }

  private startBird(targets: number[]): void {
    audio.play('bird');
    let flap = 0;
    // droppings aimed at a slot, released a bit before the bird is above it (they keep the bird's speed while falling)
    const aims: { yard: number; slot: number; releaseX: number }[] = [];
    const bird = this.cross(TEX.birdUp, BIRD_Y, SKY_DEPTH + 10, BIRD_CROSS_TIME, targets, (yard) => {
      const slot = this.hits.birdAim(yard);
      aims.push({ yard, slot, releaseX: this.slotPoint(yard, slot).x - bird.speed * DROPPING_FALL_TIME });
    });
    // aim early enough: before the bird passes the first slot of the yard
    bird.reachX = (yard) => this.slotPoint(yard, 0).x - bird.speed * DROPPING_FALL_TIME - 60;
    bird.update = (dt) => {
      flap += dt;
      bird.img.setTexture(Math.floor(flap / 0.16) % 2 ? TEX.birdDown : TEX.birdUp);
      bird.img.y = BIRD_Y + Math.sin(flap * 3) * 12;
      for (let k = aims.length - 1; k >= 0; k--) {
        if (bird.img.x < aims[k].releaseX) continue;
        const [{ yard, slot }] = aims.splice(k, 1);
        this.dropDropping(bird.img.x, bird.img.y + 16, yard, slot);
      }
    };
  }

  /** A bird dropping falls onto a line slot; the item gets dirty when it lands (moved in `update`, in step with the bird). */
  private dropDropping(x: number, y: number, yard: number, slot: number): void {
    const img = this.scene.add.image(x, y, TEX.dropping).setDepth(SKY_DEPTH + 5);
    // onto the clothes hanging there, or down to the lawn under an empty spot
    const s = this.yards[yard].lineSlots[slot];
    const taken = this.hits.slotTaken(yard, slot);
    const to = this.hits.covered(yard) ? { x: s.pegX, y: s.pegY - 14 } : taken ? this.slotPoint(yard, slot) : this.yards[yard].grid.cellCenter(s.col, s.row);
    this.droppings.push({ img, from: { x, y }, to, t: 0, yard, slot });
  }

  private updateDroppings(dt: number): void {
    for (let i = this.droppings.length - 1; i >= 0; i--) {
      const d = this.droppings[i];
      d.t = Math.min(1, d.t + dt / DROPPING_FALL_TIME);
      d.img.x = d.from.x + (d.to.x - d.from.x) * d.t;
      d.img.y = d.from.y + (d.to.y - d.from.y) * d.t * d.t; // accelerating fall
      if (d.t < 1) continue;
      d.img.destroy();
      this.droppings.splice(i, 1);
      audio.play('splat');
      if (!this.hits.birdHit(d.yard, d.slot) && !this.hits.covered(d.yard)) {
        // missed: a little white splat on the lawn that fades away
        const splat = this.scene.add.image(d.to.x, d.to.y, TEX.dropping).setScale(1.2, 0.5).setDepth(d.to.y - 1);
        this.scene.tweens.add({ targets: splat, alpha: 0, delay: 1500, duration: 1500, onComplete: () => splat.destroy() });
        continue;
      }
      for (let k = 0; k < 6; k++) {
        this.splash(d.to.x, d.to.y, { x: d.to.x + Phaser.Math.Between(-26, 26), y: d.to.y + Phaser.Math.Between(-18, 14) }, 0xf4f4ec, 0);
      }
    }
  }

  /** One kicking kid in front of each target yard; the remaining kids play next to them. */
  private kidSpots(targets: number[]): KidSpot[] {
    const kickers: KidSpot[] = [...targets].sort((a, b) => a - b).map((yard) => ({ x: this.kickX(yard), yard }));
    // the others play between two kicking kids, or beside the first / last one
    const free: number[] = [];
    for (let i = 0; i + 1 < kickers.length; i++) free.push((kickers[i].x + kickers[i + 1].x) / 2);
    free.push(kickers[0].x + KID_SPREAD, kickers[0].x - KID_SPREAD, kickers[kickers.length - 1].x + KID_SPREAD);
    const spots = [...kickers, ...free.slice(0, Math.max(0, KIDS - kickers.length)).map((x) => ({ x, yard: null }))];
    return spots.sort((a, b) => a.x - b.x);
  }

  /** Bus stop between the touch pads / key hints (centered under each yard), as close to the kids as possible. */
  private busStopX(spots: KidSpot[]): number {
    const pads = this.yards.map((y) => y.grid.leftX + YARD_WIDTH / 2);
    const gaps = [pads[0] - BUS_PAD_CLEARANCE, ...pads.slice(1).map((p, i) => (p + pads[i]) / 2), pads[pads.length - 1] + BUS_PAD_CLEARANCE];
    const kids = spots.reduce((sum, k) => sum + k.x, 0) / spots.length;
    const inside = gaps.filter((x) => x > VIEW.left + BUS_W / 2 && x < VIEW.right - BUS_W / 2);
    return inside.sort((a, b) => Math.abs(a - kids) - Math.abs(b - kids))[0] ?? kids;
  }

  /** Sidewalk spot the ball is kicked from, in front of the yard. */
  private kickX(yard: number): number {
    return this.yardCenterX(yard) - 60;
  }

  private kick(yard: number): void {
    if (this.hits.guarded(yard)) {
      this.hits.kidsScared(yard);
      return;
    }
    this.hits.kidsKicked(yard);
    this.throwBall(yard);
  }

  /** Ball kicked from the sidewalk in front of the yard, over the fence, onto the line. */
  private throwBall(yard: number): void {
    const from = { x: this.kickX(yard), y: FENCE_Y + 20 };
    const s = this.yards[yard].lineSlots;
    const to = { x: (s[0].pegX + s[s.length - 1].pegX) / 2, y: s[0].pegY + 30 };
    const ball = this.scene.add.image(from.x, from.y, LOOK.snow ? TEX.snowball : TEX.ball).setDepth(SKY_DEPTH);
    const flight = { t: 0 };
    this.scene.tweens.add({
      targets: flight,
      t: 1,
      duration: BALL_FLIGHT_TIME * 1000,
      onUpdate: () => {
        ball.x = from.x + (to.x - from.x) * flight.t;
        ball.y = from.y + (to.y - from.y) * flight.t - Math.sin(Math.PI * flight.t) * 260;
        ball.angle = flight.t * 540;
      },
      onComplete: () => {
        audio.play('ball');
        this.hits.ballHit(yard);
        // bounce away to the right and fade
        this.scene.tweens.add({ targets: ball, x: ball.x + 260, y: ball.y + 160, angle: ball.angle + 360, alpha: 0, duration: 700, ease: 'Quad.easeIn', onComplete: () => ball.destroy() });
      },
    });
  }

  /** Drops flying from (x, y) to a target point; `count` 0 = a quick spray in place. */
  private splash(x: number, y: number, to: { x: number; y: number }, color: number, count: number, texture: string = TEX.drop): void {
    const n = Math.max(1, count);
    for (let k = 0; k < n; k++) {
      const d = this.scene.add.image(x, y, texture).setTint(color).setDepth(SKY_DEPTH).setScale(Phaser.Math.FloatBetween(0.6, 1.3) * (texture === TEX.drop ? 1 : 1.5));
      const tx = to.x + (count > 0 ? Phaser.Math.Between(-30, 30) : 0);
      const ty = to.y + (count > 0 ? Phaser.Math.Between(-25, 25) : 0);
      this.scene.tweens.add({
        targets: d,
        x: tx,
        y: ty,
        duration: count > 0 ? Phaser.Math.Between(350, 550) : 500,
        ease: 'Quad.easeOut',
        onComplete: () => this.scene.tweens.add({ targets: d, alpha: 0, duration: 400, onComplete: () => d.destroy() }),
      });
    }
  }

  private startRain(targets: number[]): void {
    const ranges = targets.map((i): [number, number] => {
      const left = this.yards[i].grid.leftX;
      return [left - 40, left + YARD_WIDTH + YARD_SHEAR + 40];
    });
    const drops: RainDrop[] = [];
    for (const [a, b] of ranges) {
      for (let k = 0; k < (LOOK.snow ? DROPS.snow : DROPS.rain); k++) drops.push({ x: Phaser.Math.Between(a, b), y: Phaser.Math.Between(100, FENCE_Y), speed: LOOK.snow ? Phaser.Math.Between(120, 220) : Phaser.Math.Between(700, 950) });
    }
    this.rain = { drops, ranges };
  }

  update(dt: number): void {
    for (let i = this.crossings.length - 1; i >= 0; i--) {
      const c = this.crossings[i];
      c.img.x += c.speed * c.dir * dt;
      c.update?.(dt);
      while (c.pending.length && c.img.x >= c.reachX(c.pending[0])) c.onReach(c.pending.shift()!);
      if (c.img.x > VIEW.right + OFFSCREEN || c.img.x < VIEW.left - OFFSCREEN) {
        c.onGone?.();
        c.img.destroy();
        this.crossings.splice(i, 1);
      }
    }

    this.updateDroppings(dt);
    this.roadSnow?.update(dt);
    for (const yard of this.bus?.playing ?? []) {
      if (!this.hits.guarded(yard)) continue;
      this.bus!.scare(yard);
      this.hits.kidsScared(yard);
    }
    if (this.bus?.done) this.bus = null;
    this.puddles.forEach((p, i) => {
      const target = this.hits.hasPuddle(i) ? 1 : 0;
      p.setAlpha(Phaser.Math.Clamp(p.alpha + Math.sign(target - p.alpha) * PUDDLE_FADE * dt, 0, 1));
    });

    if (this.rain) {
      const g = this.rainGfx.clear();
      g.lineStyle(3, 0xd7ecf7, 0.75);
      g.fillStyle(0xffffff, 0.95);
      for (const d of this.rain.drops) {
        d.y += d.speed * dt;
        d.x += d.speed * dt * 0.12;
        if (d.y > FENCE_Y) {
          const [a, b] = this.rain.ranges[Math.floor(Math.random() * this.rain.ranges.length)];
          d.x = Phaser.Math.Between(a, b);
          d.y = Phaser.Math.Between(80, 140);
        }
        // snowflakes sway as they fall (the speed tells them apart)
        if (LOOK.snow) g.fillCircle(d.x + Math.sin(d.y / 40 + d.speed) * 14, d.y, 3 + (d.speed % 3));
        else g.lineBetween(d.x, d.y, d.x + 3, d.y + 22);
      }
    }
  }
}
