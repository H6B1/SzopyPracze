import Phaser from 'phaser';
import {
  TOUCH_ACTION_SIZE,
  TOUCH_ACTION_SLOP,
  TOUCH_BUTTON_SIZE,
  TOUCH_BUTTON_SPACING,
  TOUCH_DEAD_ZONE,
  TOUCH_PAD_ALPHA,
} from '../config';
import type { ControlSpot } from '../scene/gameLayout';
import { DEPTH_DX_PER_DY } from '../scene/layout';
import { DIRS, PlayerInput } from './PlayerInput';
import { TEX } from './textures';
import type { Dir } from './YardModel';

const PAD_DEPTH = 1400;
const READY_RING = 1.14; // the ring swells this much while the action would do something

// Buttons sit on a straight cross. "Up" moves one row back, which on screen goes up and to the right
// along the oblique depth axis, so the up/down arrows are tilted the same way.
const TILT = Math.atan(DEPTH_DX_PER_DY);
const DIR_PLACE: Record<Dir, number> = { up: 0, down: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
const DIR_ARROW: Record<Dir, number> = { up: TILT, down: Math.PI + TILT, left: -Math.PI / 2, right: Math.PI / 2 };

/** A round on-screen button that knows which pointers (fingers) are holding it. */
class TouchButton {
  readonly img: Phaser.GameObjects.Image;
  private readonly pointers = new Set<number>();

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    size: number,
    private readonly onPress: () => void,
    private readonly scale: number,
    slop = 0, // extra touch radius around the visible button
  ) {
    this.img = scene.add.image(x, y, texture).setScale(scale).setAlpha(TOUCH_PAD_ALPHA).setDepth(PAD_DEPTH);
    this.img.setInteractive(new Phaser.Geom.Circle(size / 2, size / 2, size / 2 + slop), Phaser.Geom.Circle.Contains);
    this.img.on('pointerdown', (p: Phaser.Input.Pointer) => this.add(p.id));
    // sliding a finger onto another button presses it (handy on the direction cross)
    this.img.on('pointerover', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.add(p.id);
    });
    this.img.on('pointerout', (p: Phaser.Input.Pointer) => this.release(p.id));
  }

  get isDown(): boolean {
    return this.pointers.size > 0;
  }

  private add(id: number): void {
    if (this.pointers.has(id)) return;
    const first = this.pointers.size === 0;
    this.pointers.add(id);
    this.img.setScale(0.9 * this.scale).setAlpha(1);
    if (first) this.onPress();
  }

  release(id: number): void {
    if (!this.pointers.delete(id) || this.pointers.size > 0) return;
    this.img.setScale(this.scale).setAlpha(TOUCH_PAD_ALPHA);
  }

  releaseAll(): void {
    this.pointers.clear();
    this.img.setScale(this.scale).setAlpha(TOUCH_PAD_ALPHA);
  }
}

/**
 * The direction cross as one big touch area: the finger's position relative to the center picks the direction
 * (the nearest arrow), so the arrows don't have to be hit exactly. Sliding the finger changes the direction.
 */
class DirPad {
  private readonly arrows: Record<Dir, Phaser.GameObjects.Image>;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly held = new Map<number, Dir>(); // pointer id -> direction

  constructor(
    scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    private readonly scale: number,
    private readonly onPress: (dir: Dir) => void,
  ) {
    const spacing = TOUCH_BUTTON_SPACING * scale;
    const place = (dir: Dir) => {
      const a = DIR_PLACE[dir];
      return scene.add
        .image(x + Math.sin(a) * spacing, y - Math.cos(a) * spacing, TEX.padArrow)
        .setScale(scale)
        .setRotation(DIR_ARROW[dir])
        .setAlpha(TOUCH_PAD_ALPHA)
        .setDepth(PAD_DEPTH);
    };
    this.arrows = { up: place('up'), down: place('down'), left: place('left'), right: place('right') };
    const r = spacing + (TOUCH_BUTTON_SIZE / 2) * scale;
    this.zone = scene.add.zone(x, y, r * 2, r * 2).setDepth(PAD_DEPTH + 1);
    this.zone.setInteractive(new Phaser.Geom.Circle(r, r, r), Phaser.Geom.Circle.Contains);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.track(p));
    this.zone.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.track(p);
    });
    this.zone.on('pointerout', (p: Phaser.Input.Pointer) => this.release(p.id));
  }

  isDown(dir: Dir): boolean {
    for (const d of this.held.values()) if (d === dir) return true;
    return false;
  }

  private dirAt(p: Phaser.Input.Pointer): Dir | null {
    const dx = p.x - this.x; // the pad belongs to the UI camera, which never moves
    const dy = p.y - this.y;
    if (Math.hypot(dx, dy) < TOUCH_DEAD_ZONE * this.scale) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  private track(p: Phaser.Input.Pointer): void {
    const dir = this.dirAt(p);
    if (dir === (this.held.get(p.id) ?? null)) return;
    const wasDown = dir !== null && this.isDown(dir);
    if (dir) this.held.set(p.id, dir);
    else this.held.delete(p.id);
    this.refresh();
    if (dir && !wasDown) this.onPress(dir);
  }

  release(id: number): void {
    if (this.held.delete(id)) this.refresh();
  }

  releaseAll(): void {
    this.held.clear();
    this.refresh();
  }

  private refresh(): void {
    for (const dir of DIRS) {
      const down = this.isDown(dir);
      this.arrows[dir].setScale((down ? 0.9 : 1) * this.scale).setAlpha(down ? 1 : TOUCH_PAD_ALPHA);
    }
  }

  destroy(): void {
    this.zone.destroy();
    DIRS.forEach((d) => this.arrows[d].destroy());
  }
}

/**
 * On-screen controls for one player: a direction cross on the left and a big action button on the right,
 * placed and sized by the match layout (scene/gameLayout.ts). Works with several fingers (and players) at once.
 */
export class TouchInput extends PlayerInput {
  private readonly dirPad: DirPad;
  private readonly action: TouchButton;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly ringScale: number;
  private ready = false;
  private readonly onPointerUp = (p: Phaser.Input.Pointer) => {
    this.dirPad.release(p.id);
    this.action.release(p.id);
  };
  private readonly onResume = () => {
    this.dirPad.releaseAll();
    this.action.releaseAll();
  };

  /** `spot`: where the buttons go and how big they are; `color`: the player's color. */
  constructor(
    private readonly scene: Phaser.Scene,
    spot: ControlSpot,
    color: number,
  ) {
    super();
    const { cross, action, scale } = spot;

    this.dirPad = new DirPad(scene, cross.x, cross.y, scale, (dir) => this.pressDirection(dir));

    // the player's color ring tells whose pad it is
    this.ringScale = scale;
    this.ring = scene.add.image(action.x, action.y, TEX.padRing).setScale(scale).setTint(color).setAlpha(TOUCH_PAD_ALPHA).setDepth(PAD_DEPTH - 1);
    this.action = new TouchButton(scene, action.x, action.y, TEX.padAction, TOUCH_ACTION_SIZE, () => this.pressAction(), scale, TOUCH_ACTION_SLOP);

    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp);
    scene.events.on(Phaser.Scenes.Events.RESUME, this.onResume); // fingers lifted while the settings were open
  }

  protected isHeld(dir: Dir): boolean {
    return this.dirPad.isDown(dir);
  }

  setReady(ready: boolean): void {
    if (ready === this.ready) return;
    this.ready = ready;
    this.scene.tweens.killTweensOf(this.ring);
    this.ring.setScale(this.ringScale).setAlpha(ready ? 1 : TOUCH_PAD_ALPHA);
    if (ready) this.scene.tweens.add({ targets: this.ring, scale: this.ringScale * READY_RING, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.ring);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp);
    this.scene.events.off(Phaser.Scenes.Events.RESUME, this.onResume);
    this.dirPad.destroy();
    this.action.img.destroy();
    this.ring.destroy();
  }
}
