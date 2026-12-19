import Phaser from 'phaser';
import {
  TOUCH_ACTION_SIZE,
  TOUCH_BUTTON_SIZE,
  TOUCH_BUTTON_SPACING,
  TOUCH_PAD_ALPHA,
  TOUCH_PAD_Y,
} from '../config';
import { DEPTH_DX_PER_DY } from '../scene/layout';
import { DIRS, PlayerInput } from './PlayerInput';
import { TEX } from './textures';
import type { Dir } from './YardModel';

const PAD_DEPTH = 1400;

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
    angle: number,
    private readonly onPress: () => void,
  ) {
    this.img = scene.add.image(x, y, texture).setRotation(angle).setAlpha(TOUCH_PAD_ALPHA).setDepth(PAD_DEPTH);
    this.img.setInteractive(new Phaser.Geom.Circle(size / 2, size / 2, size / 2), Phaser.Geom.Circle.Contains);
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
    this.img.setScale(0.9).setAlpha(1);
    if (first) this.onPress();
  }

  release(id: number): void {
    if (!this.pointers.delete(id) || this.pointers.size > 0) return;
    this.img.setScale(1).setAlpha(TOUCH_PAD_ALPHA);
  }

  releaseAll(): void {
    this.pointers.clear();
    this.img.setScale(1).setAlpha(TOUCH_PAD_ALPHA);
  }
}

/**
 * On-screen controls for one player: a direction cross on the left and a big action button on the right,
 * placed over the street below the player's yard. Works with several fingers (and players) at once.
 */
export class TouchInput extends PlayerInput {
  private readonly dirButtons: Record<Dir, TouchButton>;
  private readonly buttons: TouchButton[];
  private readonly extras: Phaser.GameObjects.GameObject[] = [];
  private readonly onPointerUp = (p: Phaser.Input.Pointer) => this.buttons.forEach((b) => b.release(p.id));
  private readonly onResume = () => this.buttons.forEach((b) => b.releaseAll());

  /** `left` and `width`: horizontal extent of the player's yard front; `color`: the player's color. */
  constructor(
    private readonly scene: Phaser.Scene,
    left: number,
    width: number,
    color: number,
  ) {
    super();
    const crossX = left + width * 0.26;
    const actionX = left + width * 0.78;
    const y = TOUCH_PAD_Y;

    const make = (dir: Dir) => {
      const a = DIR_PLACE[dir];
      const bx = crossX + Math.sin(a) * TOUCH_BUTTON_SPACING;
      const by = y - Math.cos(a) * TOUCH_BUTTON_SPACING;
      return new TouchButton(scene, bx, by, TEX.padArrow, TOUCH_BUTTON_SIZE, DIR_ARROW[dir], () => this.pressDirection(dir));
    };
    this.dirButtons = { up: make('up'), down: make('down'), left: make('left'), right: make('right') };

    // the player's color ring tells whose pad it is
    this.extras.push(scene.add.image(actionX, y, TEX.padRing).setTint(color).setAlpha(TOUCH_PAD_ALPHA).setDepth(PAD_DEPTH - 1));
    const action = new TouchButton(scene, actionX, y, TEX.padAction, TOUCH_ACTION_SIZE, 0, () => this.pressAction());

    this.buttons = [...DIRS.map((d) => this.dirButtons[d]), action];
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp);
    scene.events.on(Phaser.Scenes.Events.RESUME, this.onResume); // fingers lifted while the settings were open
  }

  protected isHeld(dir: Dir): boolean {
    return this.dirButtons[dir].isDown;
  }

  destroy(): void {
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp);
    this.scene.events.off(Phaser.Scenes.Events.RESUME, this.onResume);
    this.buttons.forEach((b) => b.img.destroy());
    this.extras.forEach((o) => o.destroy());
  }
}
