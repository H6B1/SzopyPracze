import Phaser from 'phaser';
import { BALL_FLIGHT_TIME, BIRD_CROSS_TIME, CAR_CROSS_TIME, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { audio } from '../audio/AudioEngine';
import type { Obstacle } from '../game/ObstacleScheduler';
import { TEX } from '../game/textures';
import type { YardAnchors } from '../scene/drawYard';
import { LANE_Y } from '../scene/drawStreet';
import { FENCE_Y, YARD_SHEAR, YARD_WIDTH } from '../scene/layout';

const CAR_DEPTH = 1300; // above the front fence, below the touch pads
const SKY_DEPTH = 1000; // bird, ball, splashes: above the yards
const RAIN_DEPTH = 1050;
const MUD = 0x7a5a3a;
const BIRD_Y = 400;
const RAIN_DARKNESS = 0.18;
const PUDDLE_X = 140; // left of every yard: the car drives through it first, then splashes the yards

/** What the game does when an effect actually reaches a yard; returns the hit line slots. */
export interface ObstacleHits {
  carSplash(yard: number): number[];
  birdDrop(yard: number): number | null;
  ballHit(yard: number): number | null;
}

/** Something crossing the screen that hits yards as it passes over them. */
interface Crossing {
  img: Phaser.GameObjects.Image;
  speed: number; // px/s
  pending: number[]; // yards not reached yet
  onReach: (yard: number) => void;
  update?: (dt: number) => void;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
}

/** Visuals of the obstacles (car, bird, ball, rain); the hits themselves are applied through `ObstacleHits`. */
export class ObstacleFx {
  private readonly crossings: Crossing[] = [];
  private puddle: Phaser.GameObjects.Image | null = null;
  private readonly darkness: Phaser.GameObjects.Rectangle;
  private readonly rainGfx: Phaser.GameObjects.Graphics;
  private rain: { drops: RainDrop[]; ranges: [number, number][] } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly yards: YardAnchors[],
    private readonly hits: ObstacleHits,
  ) {
    this.darkness = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1d2a3a, 1).setOrigin(0).setAlpha(0).setDepth(RAIN_DEPTH - 1);
    this.rainGfx = scene.add.graphics().setDepth(RAIN_DEPTH);
  }

  private yardCenterX(i: number): number {
    const grid = this.yards[i].grid;
    return grid.corner(grid.cols / 2, grid.rows / 2).x;
  }

  private slotPoint(yard: number, slot: number): { x: number; y: number } {
    const s = this.yards[yard].lineSlots[slot];
    return { x: s.pegX, y: s.pegY + 30 };
  }

  warn(o: Obstacle): void {
    if (o.type === 'car') {
      this.puddle = this.scene.add.image(PUDDLE_X, LANE_Y.far + 16, TEX.puddle).setDepth(CAR_DEPTH - 1).setAlpha(0);
      this.scene.tweens.add({ targets: this.puddle, alpha: 1, duration: 600 });
    }
    if (o.type === 'rain') this.scene.tweens.add({ targets: this.darkness, alpha: RAIN_DARKNESS, duration: 1500 });
  }

  start(o: Obstacle, targets: number[]): void {
    switch (o.type) {
      case 'car':
        return this.startCar(targets);
      case 'bird':
        return this.startBird(targets);
      case 'ball':
        targets.forEach((t) => this.throwBall(t));
        return;
      case 'rain':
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

  private cross(texture: string, y: number, depth: number, time: number, targets: number[], onReach: (yard: number) => void): Crossing {
    const img = this.scene.add.image(-140, y, texture).setDepth(depth);
    const c: Crossing = {
      img,
      speed: (GAME_WIDTH + 280) / time,
      pending: [...targets].sort((a, b) => this.yardCenterX(a) - this.yardCenterX(b)),
      onReach,
    };
    this.crossings.push(c);
    return c;
  }

  private startCar(targets: number[]): void {
    audio.play('carHorn');
    const car = this.cross(TEX.car, LANE_Y.far, CAR_DEPTH, CAR_CROSS_TIME, targets, (yard) => {
      for (const slot of this.hits.carSplash(yard)) this.splash(car.img.x, FENCE_Y, this.slotPoint(yard, slot), MUD, 14);
    });
    car.img.setOrigin(0.5, 0.8);
    // splash out of the puddle when the car drives through it
    let splashed = false;
    car.update = () => {
      if (splashed || !this.puddle || car.img.x < this.puddle.x) return;
      splashed = true;
      audio.play('splash');
      for (let k = 0; k < 10; k++) this.splash(this.puddle.x, LANE_Y.far, { x: this.puddle.x + Phaser.Math.Between(-120, 160), y: LANE_Y.far - Phaser.Math.Between(40, 140) }, 0x6f9fc0, 0);
      const puddle = this.puddle;
      this.puddle = null;
      this.scene.tweens.add({ targets: puddle, alpha: 0, duration: 800, onComplete: () => puddle.destroy() });
    };
  }

  private startBird(targets: number[]): void {
    audio.play('bird');
    let flap = 0;
    const bird = this.cross(TEX.birdUp, BIRD_Y, SKY_DEPTH + 10, BIRD_CROSS_TIME, targets, (yard) => {
      const slot = this.hits.birdDrop(yard);
      if (slot !== null) this.splash(bird.img.x, bird.img.y + 16, this.slotPoint(yard, slot), 0xf4f4f0, 1, false);
    });
    bird.update = (dt) => {
      flap += dt;
      bird.img.setTexture(Math.floor(flap / 0.16) % 2 ? TEX.birdDown : TEX.birdUp);
      bird.img.y = BIRD_Y + Math.sin(flap * 3) * 12;
    };
  }

  /** Ball kicked from the sidewalk in front of the yard, over the fence, onto the line. */
  private throwBall(yard: number): void {
    const from = { x: this.yardCenterX(yard) - 60, y: FENCE_Y + 20 };
    const s = this.yards[yard].lineSlots;
    const to = { x: (s[0].pegX + s[s.length - 1].pegX) / 2, y: s[0].pegY + 30 };
    const ball = this.scene.add.image(from.x, from.y, TEX.ball).setDepth(SKY_DEPTH);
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
  private splash(x: number, y: number, to: { x: number; y: number }, color: number, count: number, spread = true): void {
    const n = Math.max(1, count);
    for (let k = 0; k < n; k++) {
      const d = this.scene.add.image(x, y, TEX.drop).setTint(color).setDepth(SKY_DEPTH).setScale(spread ? Phaser.Math.FloatBetween(0.6, 1.3) : 1.4);
      const tx = to.x + (spread && count > 0 ? Phaser.Math.Between(-30, 30) : 0);
      const ty = to.y + (spread && count > 0 ? Phaser.Math.Between(-25, 25) : 0);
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
      for (let k = 0; k < 70; k++) drops.push({ x: Phaser.Math.Between(a, b), y: Phaser.Math.Between(100, FENCE_Y), speed: Phaser.Math.Between(700, 950) });
    }
    this.rain = { drops, ranges };
  }

  update(dt: number): void {
    for (let i = this.crossings.length - 1; i >= 0; i--) {
      const c = this.crossings[i];
      c.img.x += c.speed * dt;
      c.update?.(dt);
      while (c.pending.length && c.img.x >= this.yardCenterX(c.pending[0])) c.onReach(c.pending.shift()!);
      if (c.img.x > GAME_WIDTH + 140) {
        c.img.destroy();
        this.crossings.splice(i, 1);
      }
    }

    if (this.rain) {
      const g = this.rainGfx.clear();
      g.lineStyle(3, 0xd7ecf7, 0.75);
      for (const d of this.rain.drops) {
        d.y += d.speed * dt;
        d.x += d.speed * dt * 0.12;
        if (d.y > FENCE_Y) {
          const [a, b] = this.rain.ranges[Math.floor(Math.random() * this.rain.ranges.length)];
          d.x = Phaser.Math.Between(a, b);
          d.y = Phaser.Math.Between(80, 140);
        }
        g.lineBetween(d.x, d.y, d.x + 3, d.y + 22);
      }
    }
  }
}
