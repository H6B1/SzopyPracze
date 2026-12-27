import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { BUS_ARRIVE_TIME, KIDS_PLAY_TIME } from '../config';
import { audio } from '../audio/AudioEngine';
import { KID_SPECS } from '../game/raccoons';
import { BUS_DOOR_DX, BUS_W, TEX } from '../game/textures';
import { LANE_Y } from '../scene/drawStreet';
import { FENCE_Y } from '../scene/layout';

const BUS_DEPTH = 1302; // in the near lane, in front of the far-lane cars, below the touch pads
const KID_Y = FENCE_Y + 22; // feet on the sidewalk
const HOP_TIME = 1.1; // s from the bus door to the sidewalk
const HOP_HEIGHT = 22;
const KID_DELAY = 250; // ms between the kids getting off

/** Where a kid plays; kids in front of a yard (`yard` set) kick the ball into it. */
export interface KidSpot {
  x: number;
  yard: number | null;
}

/**
 * The ball obstacle as a little show: a school bus pulls up in the near lane, the kids hop out
 * onto the sidewalk, play for a moment, kick balls over the fences, hop back in and the bus leaves.
 * Driven by scene tweens and timers, so it pauses with the scene.
 */
export class SchoolBus {
  /** True once the bus has left the screen. */
  done = false;
  private readonly bus: Phaser.GameObjects.Image;
  private readonly kids: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly spots: KidSpot[],
    private readonly kick: (yard: number) => void,
    stopX: number,
  ) {
    // driving left, so the texture (drawn facing right) is flipped and the door is left of the center
    this.bus = scene.add.image(VIEW.right + BUS_W / 2 + 20, LANE_Y.near, TEX.bus).setOrigin(0.5, 0.81).setFlipX(true).setDepth(BUS_DEPTH);
    audio.play('busHorn');
    scene.tweens.add({ targets: this.bus, x: stopX, duration: BUS_ARRIVE_TIME * 1000, ease: 'Cubic.easeOut', onComplete: () => this.unload() });
  }

  /** Where the kids appear from behind the bus (the door side faces the sidewalk). */
  private get door(): { x: number; y: number } {
    return { x: this.bus.x - BUS_DOOR_DX, y: LANE_Y.near - 40 };
  }

  private unload(): void {
    audio.play('kids');
    const { x, y } = this.door;
    this.spots.forEach((spot, i) => {
      const kid = this.scene.add.image(x, y, TEX.kid(i % KID_SPECS.length)).setOrigin(0.5, 1).setDepth(BUS_DEPTH - 1);
      this.kids.push(kid);
      this.scene.time.delayedCall(i * KID_DELAY, () => this.hop(kid, spot.x, KID_Y, HOP_TIME, 4, () => kid.setDepth(KID_Y)));
    });
    this.scene.time.delayedCall((this.spots.length - 1) * KID_DELAY + HOP_TIME * 1000, () => this.play());
  }

  private play(): void {
    const bounce = 180; // ms up (and the same down)
    this.kids.forEach((kid, i) =>
      this.scene.tweens.add({
        targets: kid,
        y: KID_Y - 14,
        duration: bounce,
        yoyo: true,
        repeat: Math.max(0, Math.round((KIDS_PLAY_TIME * 1000) / (2 * bounce)) - 1),
        delay: i * 90,
        ease: 'Sine.easeOut',
      }),
    );
    this.scene.time.delayedCall(KIDS_PLAY_TIME * 1000 + 300, () => {
      for (const spot of this.spots) if (spot.yard !== null) this.kick(spot.yard);
      this.scene.time.delayedCall(1600, () => this.leave());
    });
  }

  private leave(): void {
    audio.play('kids');
    const { x, y } = this.door;
    this.kids.forEach((kid, i) =>
      this.scene.time.delayedCall(i * KID_DELAY, () => {
        kid.setDepth(BUS_DEPTH - 1);
        this.hop(kid, x, y, HOP_TIME * 0.8, 3, () => kid.destroy());
      }),
    );
    this.scene.time.delayedCall((this.kids.length - 1) * KID_DELAY + HOP_TIME * 800 + 300, () => {
      audio.play('busHorn');
      this.scene.tweens.add({
        targets: this.bus,
        x: VIEW.left - BUS_W,
        duration: 2200,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          this.bus.destroy();
          this.done = true;
        },
      });
    });
  }

  /** Moves a kid in little hops. */
  private hop(img: Phaser.GameObjects.Image, x: number, y: number, time: number, hops: number, onComplete: () => void): void {
    const from = { x: img.x, y: img.y };
    const p = { t: 0 };
    this.scene.tweens.add({
      targets: p,
      t: 1,
      duration: time * 1000,
      onUpdate: () => {
        img.x = from.x + (x - from.x) * p.t;
        img.y = from.y + (y - from.y) * p.t - Math.abs(Math.sin(Math.PI * hops * p.t)) * HOP_HEIGHT;
      },
      onComplete,
    });
  }
}
