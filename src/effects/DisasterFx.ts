import Phaser from 'phaser';
import { audio, type Loop } from '../audio/AudioEngine';
import { DISASTER_DURATION, DISASTER_STRIKE, DISASTER_WARNING_TIME, GARDEN_ROWS, LOCUST_BITE_POINTS, type DisasterType } from '../config';
import { COVER_ALL, VIEW } from '../core/view';
import { tornadoArrival, type Mishap } from '../game/disasters';
import { TEX } from '../game/textures';
import { vehicleOriginY, vehicleTexture, type Vehicle } from '../game/vehicles';
import type { CellPos } from '../game/YardModel';
import { t } from '../i18n';
import { LANE_Y } from '../scene/drawStreet';
import type { GardenGrid, Point } from '../scene/gardenGrid';
import { FENCE_Y, GARDEN_BACK_Y } from '../scene/layout';
import { UI, UI_FONT } from '../ui/theme';
import { DISASTER_TEX } from './disasterTextures';

const SKY_DEPTH = 1000; // things flying above the yards
const HAZE_DEPTH = 1060; // smog, sand and water over everything in the yards
const CAR_DEPTH = 1304; // in front of the usual traffic
const FADE_MS = 700;

const FLOCK = 34;
const POOP_EVERY = 0.07; // s
const POOP_STAYS = 6000; // ms
const FUNNEL_RINGS = 15;
const FUNNEL_FOOT_Y = FENCE_Y - 120;
const DIESELS = 14;
const DIESEL_GAP = 0.32; // s between two cars
const DIESEL_CROSS_TIME = 2.6; // s
const EXHAUST_EVERY = 0.09; // s between puffs of one car
const LOCUSTS = 110;
const SAND_STREAKS = 70;
const DUCKS = 4;
const FLOOD_TOP_Y = GARDEN_BACK_Y + 60;
const FLOOD_DRAIN_TIME = 2; // s
const HIC_EVERY = 1.7; // s

const LOOP_OF: Partial<Record<DisasterType, Loop>> = { tornado: 'tornado', diesel: 'engines', locusts: 'swarm', sandstorm: 'wind', flood: 'flood' };

const { FloatBetween, Clamp, Linear } = Phaser.Math;
const DIESEL_CARS: Vehicle[] = ['carMustard', 'carTeal', 'carCoral', 'carViolet', 'carWhite'];

/** Everything seen and heard of the natural disasters (what they do is up to game/disasters.ts). */
export class DisasterFx {
  private type: DisasterType | null = null;
  private time = 0;
  private frame: (dt: number, neighbours: (CellPos | null)[]) => void = () => {};
  /** Objects of the disaster in progress; they fade away at its end. */
  private parts: Phaser.GameObjects.GameObject[] = [];
  private loop: Loop | null = null;
  /** Laundry circling in the tornado. */
  private debris: { img: Phaser.GameObjects.Image; angle: number; height: number }[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly grids: GardenGrid[],
  ) {}

  warn(type: DisasterType): void {
    if (type === 'birds') {
      audio.play('eagle');
      const eagle = this.scene.add.image(VIEW.left - 250, VIEW.top + 170, DISASTER_TEX.eagle).setScale(1.5).setDepth(SKY_DEPTH + 40);
      this.scene.tweens.add({ targets: eagle, x: VIEW.right + 250, duration: DISASTER_WARNING_TIME * 1000, onComplete: () => eagle.destroy() });
      this.scene.tweens.add({ targets: eagle, y: eagle.y + 90, scaleY: 1.2, yoyo: true, repeat: -1, duration: 420, ease: 'Sine.easeInOut' });
    } else audio.play(type === 'diesel' ? 'diesel' : type === 'neighbour' ? 'hiccup' : 'siren');
  }

  start(type: DisasterType): void {
    this.end();
    this.type = type;
    this.time = 0;
    this.frame = this[type]();
    this.loop = LOOP_OF[type] ?? null;
    if (this.loop) audio.startLoop(this.loop);
  }

  update(dt: number, neighbours: (CellPos | null)[]): void {
    if (!this.type) return;
    this.time += dt;
    this.frame(dt, neighbours);
  }

  end(): void {
    if (this.loop) audio.stopLoop(this.loop);
    this.loop = null;
    this.type = null;
    this.frame = () => {};
    const gone = [...this.parts, ...this.debris.map((d) => d.img)];
    this.parts = [];
    this.debris = [];
    if (gone.length > 0) this.scene.tweens.add({ targets: gone, alpha: 0, duration: FADE_MS, onComplete: () => gone.forEach((o) => o.destroy()) });
  }

  /** Something has happened to the laundry or a raccoon in a yard. */
  mishap(yard: number, { kind, item, col, row }: Mishap): void {
    const at = this.grids[yard].cellCenter(col, row);
    if (kind === 'bite') {
      this.shout(at, `-${LOCUST_BITE_POINTS}`);
      return;
    }
    if (!item) return;
    if (kind === 'soiled') {
      if (this.type === 'birds') this.poop({ x: at.x + FloatBetween(-20, 20), y: at.y - 40 });
      else this.puff(at.x, at.y - 40, this.type === 'diesel' ? 0x1c1c1c : 0xc79a55, 1.2);
      return;
    }
    if (kind === 'spill') {
      audio.play('ball');
      this.puff(at.x, at.y - 30, 0xffffff, 1);
      return;
    }
    const img = this.scene.add.image(at.x, at.y - 40, TEX.clothes(item.type, item.state === 'dirty')).setDepth(SKY_DEPTH + 20);
    if (kind === 'eaten') {
      audio.play('chomp');
      this.scene.tweens.add({ targets: img, scale: 0, angle: 90, duration: 500, ease: 'Bounce.easeIn', onComplete: () => img.destroy() });
    } else if (this.type === 'tornado') {
      this.debris.push({ img, angle: FloatBetween(0, Math.PI * 2), height: FloatBetween(0.2, 0.95) });
    } else {
      // floats away on the flood
      img.setDepth(HAZE_DEPTH + 5);
      this.scene.tweens.add({ targets: img, x: VIEW.right + 100, duration: FloatBetween(3000, 5500), ease: 'Sine.easeIn', onComplete: () => img.destroy() });
      this.scene.tweens.add({ targets: img, y: img.y - 16, angle: 25, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.easeInOut' });
    }
  }

  // ---- the disasters: each sets its objects up and returns what to do every frame ----

  private birds(): typeof this.frame {
    const birds = Array.from({ length: FLOCK }, () => ({
      img: this.keep(this.scene.add.image(0, 0, TEX.birdUp).setScale(FloatBetween(0.9, 1.7)).setDepth(SKY_DEPTH + 30)),
      x: FloatBetween(-0.7, 0),
      y: FloatBetween(0.06, 0.4),
      speed: FloatBetween(0.22, 0.38), // screens per second
      phase: FloatBetween(0, 6),
    }));
    let next = 0;
    return (dt) => {
      const [w, h] = [VIEW.right - VIEW.left, VIEW.bottom - VIEW.top];
      for (const b of birds) {
        b.x += b.speed * dt;
        if (b.x > 1.05) b.x = -0.05; // round again
        b.img
          .setPosition(VIEW.left + b.x * w, VIEW.top + b.y * h + Math.sin(this.time * 3 + b.phase) * 22)
          .setTexture(Math.sin(this.time * 16 + b.phase) > 0 ? TEX.birdUp : TEX.birdDown);
      }
      for (next -= dt; next <= 0; next += POOP_EVERY) {
        const { img, x } = Phaser.Utils.Array.GetRandom(birds);
        if (x > 0 && x < 1) this.poop({ x: img.x + 60, y: FloatBetween(GARDEN_BACK_Y - 120, FENCE_Y + 20) }, img);
      }
    };
  }

  private tornado(): typeof this.frame {
    const rings = Array.from({ length: FUNNEL_RINGS }, (_, i) => {
      const ring = this.scene.add.image(0, 0, DISASTER_TEX.whirl).setTint(i % 2 ? 0x8d8578 : 0xa9a091).setDepth(SKY_DEPTH + 10 + i * 0.1);
      return this.keep(ring);
    });
    const row = GARDEN_ROWS / 2;
    const left = this.grids[0].corner(0, row).x;
    const last = this.grids[this.grids.length - 1];
    const right = last.corner(last.cols, row).x;
    const [from, to] = [tornadoArrival(0), tornadoArrival(1)];
    return (dt) => {
      const k = this.time / DISASTER_DURATION.tornado;
      const x = left + ((right - left) * (k - from)) / (to - from);
      const top = VIEW.top - 40;
      const centerAt = (u: number) => x + Math.sin(this.time * 3 + u * 5) * 46 * (0.3 + u);
      const alpha = Clamp(this.time * 2, 0, 0.92);
      rings.forEach((ring, i) => {
        const u = i / (FUNNEL_RINGS - 1); // 0: the foot, 1: the clouds
        ring
          .setPosition(centerAt(u) + Math.sin(this.time * 14 + i * 1.7) * 10, Linear(FUNNEL_FOOT_Y, top, u))
          .setScale(0.4 + u * u * 2.6, 0.7 + u * 1.5)
          .setAlpha(alpha);
      });
      for (const d of this.debris) {
        d.angle += dt * 7;
        const target = { x: centerAt(d.height) + Math.cos(d.angle) * (90 + 170 * d.height), y: Linear(FUNNEL_FOOT_Y, top, d.height) + Math.sin(d.angle) * 30 };
        const pull = Math.min(1, dt * 6);
        d.img.x += (target.x - d.img.x) * pull;
        d.img.y += (target.y - d.img.y) * pull;
        d.img.setAngle(d.img.angle + dt * 500).setDepth(SKY_DEPTH + (Math.sin(d.angle) > 0 ? 20 : 5));
      }
      this.scene.cameras.main.shake(80, 0.0025, true);
      if (Math.random() < dt * 14) this.puff(x + FloatBetween(-90, 90), FUNNEL_FOOT_Y + FloatBetween(-10, 40), 0x9a8460, 1.3);
    };
  }

  private diesel(): typeof this.frame {
    const smog = this.haze(0x15130f);
    const cars = Array.from({ length: DIESELS }, (_, i) => {
      const dir = i % 2 ? -1 : 1; // far lane to the right, near lane to the left
      const img = this.scene.add.image(-9999, dir > 0 ? LANE_Y.far : LANE_Y.near, vehicleTexture(DIESEL_CARS[i % DIESEL_CARS.length]));
      img.setOrigin(0.5, vehicleOriginY(DIESEL_CARS[i % DIESEL_CARS.length])).setFlipX(dir < 0).setTint(0xb0a080).setDepth(CAR_DEPTH + (dir > 0 ? 0 : 2));
      return { img: this.keep(img), dir, start: i * DIESEL_GAP, puff: 0 };
    });
    return (dt) => {
      const w = VIEW.right - VIEW.left + 300;
      for (const c of cars) {
        const u = (this.time - c.start) / DIESEL_CROSS_TIME;
        const on = u > 0 && u < 1;
        c.img.setVisible(on);
        if (!on) continue;
        const y = (c.dir > 0 ? LANE_Y.far : LANE_Y.near) + Math.sin(this.time * 50 + c.start) * 2; // rattling
        c.img.setPosition(c.dir > 0 ? VIEW.left - 150 + u * w : VIEW.right + 150 - u * w, y);
        c.puff -= dt;
        if (c.puff > 0) continue;
        c.puff = EXHAUST_EVERY;
        this.puff(c.img.x - c.dir * 115, y - 20, 0x161616, FloatBetween(1.6, 3), CAR_DEPTH - 1);
      }
      const clearing = (DISASTER_DURATION.diesel - this.time) / 1.5;
      smog.setAlpha(0.5 * Clamp(Math.min(this.time / DISASTER_STRIKE.diesel, clearing), 0, 1));
    };
  }

  private locusts(): typeof this.frame {
    const shade = this.haze(0x5d6b1e);
    const area = { left: this.grids[0].leftX, right: this.grids[this.grids.length - 1].corner(this.grids[0].cols, 0).x };
    const spot = () => ({ x: FloatBetween(area.left, area.right), y: FloatBetween(GARDEN_BACK_Y - 140, FENCE_Y) });
    const swarm = Array.from({ length: LOCUSTS }, () => ({
      img: this.keep(this.scene.add.image(VIEW.left - FloatBetween(20, 700), FloatBetween(VIEW.top, FENCE_Y), DISASTER_TEX.locust).setScale(FloatBetween(0.8, 1.5)).setDepth(SKY_DEPTH + 30)),
      goal: spot(),
      speed: FloatBetween(350, 700),
    }));
    return (dt) => {
      shade.setAlpha(0.22 * Clamp(this.time, 0, 1));
      for (const l of swarm) {
        const dx = l.goal.x - l.img.x;
        const dy = l.goal.y - l.img.y;
        const dist = Math.hypot(dx, dy);
        const step = l.speed * dt;
        if (dist <= step) l.goal = spot();
        else l.img.setPosition(l.img.x + (dx / dist) * step + FloatBetween(-4, 4), l.img.y + (dy / dist) * step + FloatBetween(-6, 6)).setFlipX(dx < 0);
      }
    };
  }

  private sandstorm(): typeof this.frame {
    const sand = this.haze(0xd2a052);
    const streaks = Array.from({ length: SAND_STREAKS }, () => ({
      img: this.keep(this.scene.add.image(-9999, 0, DISASTER_TEX.streak).setTint(Math.random() < 0.5 ? 0xf0d49a : 0x9c7434).setAlpha(0).setDepth(HAZE_DEPTH + 1)),
      x: Math.random(),
      y: Math.random(),
      speed: FloatBetween(0.9, 1.9), // screens per second
    }));
    return (dt) => {
      const strength = Clamp(Math.min(this.time / 1.5, (DISASTER_DURATION.sandstorm - this.time) / 1.5), 0, 1);
      sand.setAlpha(strength * (0.8 + 0.1 * Math.sin(this.time * 2)));
      for (const s of streaks) {
        s.x += s.speed * dt;
        if (s.x > 1.15) Object.assign(s, { x: -0.15, y: Math.random() });
        s.img
          .setPosition(Linear(VIEW.left, VIEW.right, s.x), Linear(VIEW.top, VIEW.bottom, s.y) + Math.sin(this.time * 4 + s.speed * 9) * 14)
          .setAlpha(0.6 * strength);
      }
    };
  }

  private flood(): typeof this.frame {
    const water = this.keep(this.scene.add.graphics().setDepth(HAZE_DEPTH));
    const ducks = Array.from({ length: DUCKS }, (_, i) => ({
      img: this.keep(this.scene.add.image(-9999, 0, DISASTER_TEX.duck).setOrigin(0.5, 0.8).setDepth(HAZE_DEPTH + 6)),
      x: -0.1 - i * 0.24,
      down: 30 + (i % 2) * 110, // px in front of the far shore
    }));
    return (dt) => {
      const full = Clamp(Math.min(this.time / DISASTER_STRIKE.flood, (DISASTER_DURATION.flood - this.time) / FLOOD_DRAIN_TIME), 0, 1);
      const level = Linear(VIEW.bottom + 30, FLOOD_TOP_Y, Phaser.Math.Easing.Sine.InOut(full));
      const wave = (x: number, shift: number) => level + shift + Math.sin(x / 90 + this.time * 3 + shift) * 9 + Math.sin(x / 37 - this.time * 4) * 4;
      water.clear();
      [[0, 0x4f9ad0, 0.6], [46, 0x3c82ba, 0.35], [130, 0x2f6fa6, 0.35]].forEach(([shift, color, alpha]) => {
        const surface: Phaser.Math.Vector2[] = [];
        for (let x = VIEW.left - 40; x <= VIEW.right + 40; x += 20) surface.push(new Phaser.Math.Vector2(x, wave(x, shift)));
        const shape = [...surface, new Phaser.Math.Vector2(VIEW.right + 40, VIEW.bottom + 60), new Phaser.Math.Vector2(VIEW.left - 40, VIEW.bottom + 60)];
        water.fillStyle(color, alpha).fillPoints(shape, true);
        water.lineStyle(5, 0xd9f0fb, 0.8).strokePoints(surface, false);
      });
      for (const d of ducks) {
        d.x += dt * 0.17;
        const x = Linear(VIEW.left, VIEW.right, d.x);
        d.img.setPosition(x, wave(x, d.down)).setAngle(Math.sin(this.time * 3 + d.down) * 12);
      }
    };
  }

  private neighbour(): typeof this.frame {
    const bodies = this.grids.map(() => this.keep(this.scene.add.image(-9999, 0, DISASTER_TEX.neighbour).setOrigin(0.5, 0.95)));
    let hic = 0.5;
    return (dt, neighbours) => {
      hic -= dt;
      const hiccup = hic <= 0;
      if (hiccup) {
        hic = HIC_EVERY;
        audio.play('hiccup');
      }
      neighbours.forEach((pos, i) => {
        if (!pos) return;
        const { rows } = this.grids[i];
        const at = this.grids[i].cellCenter(pos.col, Math.min(pos.row, rows - 1));
        const street = this.grids[i].cellCenter(pos.col, rows);
        // over the shut gate instead of through it
        const over = Clamp(pos.row - (rows - 1), 0, 1);
        const x = Linear(at.x, street.x, over);
        const y = Linear(at.y, street.y, over);
        bodies[i]
          .setPosition(x + Math.sin(this.time * 2.3) * 14, y - Math.sin(Math.PI * over) * 70)
          .setAngle(Math.sin(this.time * 3.1) * 17)
          .setDepth(y + 0.3);
        if (hiccup) this.shout({ x, y: y - 40 }, t('event.hic'));
      });
    };
  }

  // ---- building blocks ----

  private keep<T extends Phaser.GameObjects.GameObject>(part: T): T {
    this.parts.push(part);
    return part;
  }

  /** A flat color over the whole world, invisible at first. */
  private haze(color: number): Phaser.GameObjects.Rectangle {
    const middle = { x: (VIEW.left + VIEW.right) / 2, y: (VIEW.top + VIEW.bottom) / 2 };
    return this.keep(this.scene.add.rectangle(middle.x, middle.y, COVER_ALL, COVER_ALL, color).setAlpha(0).setDepth(HAZE_DEPTH));
  }

  private puff(x: number, y: number, color: number, scale: number, depth = SKY_DEPTH + 15): void {
    const img = this.scene.add.image(x, y, DISASTER_TEX.puff).setTint(color).setScale(scale * 0.4).setAlpha(0.85).setDepth(depth);
    this.scene.tweens.add({ targets: img, y: y - FloatBetween(50, 150), scale, alpha: 0, duration: FloatBetween(700, 1500), ease: 'Sine.easeOut', onComplete: () => img.destroy() });
  }

  /** A dropping falls (from a bird, or out of nowhere) and stays as a splat for a while. */
  private poop(to: Point, from: Point = { x: to.x - 40, y: VIEW.top }): void {
    const img = this.scene.add.image(from.x, from.y, TEX.dropping).setScale(1.3).setDepth(SKY_DEPTH + 25);
    const land = () => {
      if (Math.random() < 0.3) audio.play('splat');
      img.setScale(2, 0.9);
      this.scene.tweens.add({ targets: img, alpha: 0, delay: POOP_STAYS, duration: 1000, onComplete: () => img.destroy() });
    };
    this.scene.tweens.add({ targets: img, x: to.x, y: to.y, duration: 550, ease: 'Quad.easeIn', onComplete: land });
  }

  private shout(at: Point, text: string): void {
    const label = this.scene.add
      .text(at.x, at.y - 120, text, { fontFamily: UI_FONT, fontSize: '44px', color: '#ffb09a', fontStyle: 'bold', stroke: UI.inkCss, strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(1200);
    this.scene.tweens.add({ targets: label, y: label.y - 60, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => label.destroy() });
  }
}
