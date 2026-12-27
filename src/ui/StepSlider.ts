import Phaser from 'phaser';
import { designPoint } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { UI, UI_FONT } from './theme';

export interface StepSliderOptions {
  /** Left end of the track. */
  x: number;
  y: number;
  width: number;
  /** Label of each step, shown next to the slider for the current one. */
  labels: string[];
  index: number;
  onChange: (index: number) => void;
  /** Call onChange only when the knob is released (for changes that rebuild the screen). */
  commitOnRelease?: boolean;
  labelSize?: number;
}

const TRACK_H = 22;
const KNOB_R = 34;
const STOP_R = 7;
const HIT_H = 100; // generous touch area
const TAP_SLOP = 12; // px: a two-step (on/off) slider counts a press that moved less than this as a tap; more up or down = scrolling

/**
 * Touch-friendly slider with a few discrete steps: drag the knob or tap the track;
 * the knob snaps to the nearest step and the current step's label is shown to the right.
 * A two-step (on/off) slider flips on every tap, wherever it lands; dragging still works.
 * A press that moves mostly up or down is let go (the finger is scrolling a list, not using the slider).
 * Returns its game objects (to put them into a container) and the touch zone.
 */
export function createStepSlider(scene: Phaser.Scene, o: StepSliderOptions): { objects: Phaser.GameObjects.GameObject[]; zone: Phaser.GameObjects.Zone } {
  const steps = o.labels.length;
  const stepX = (i: number) => o.x + (o.width * i) / (steps - 1);
  let index = o.index;
  let dragging: number | null = null; // pointer id
  const toggle = steps === 2;
  let downX = 0;
  let downY = 0;
  let moved = false; // toggle: the press became a drag

  const g = scene.add.graphics();
  const label = scene.add
    .text(o.x + o.width + KNOB_R + 30, o.y, '', { fontFamily: UI_FONT, fontSize: `${o.labelSize ?? 40}px`, color: UI.inkCss, fontStyle: 'bold' })
    .setOrigin(0, 0.5);

  const draw = (pressed: boolean) => {
    const kx = stepX(index);
    g.clear();
    // track: filled up to the knob
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(o.x - TRACK_H / 2, o.y - TRACK_H / 2 + 4, o.width + TRACK_H, TRACK_H, TRACK_H / 2);
    g.fillStyle(UI.button, 1).fillRoundedRect(o.x - TRACK_H / 2, o.y - TRACK_H / 2, o.width + TRACK_H, TRACK_H, TRACK_H / 2);
    if (kx > o.x) g.fillStyle(UI.buttonSelected, 1).fillRoundedRect(o.x - TRACK_H / 2, o.y - TRACK_H / 2, kx - o.x + TRACK_H, TRACK_H, TRACK_H / 2);
    g.lineStyle(4, UI.ink, 1).strokeRoundedRect(o.x - TRACK_H / 2, o.y - TRACK_H / 2, o.width + TRACK_H, TRACK_H, TRACK_H / 2);
    // step marks
    for (let i = 0; i < steps; i++) g.fillStyle(UI.ink, 0.55).fillCircle(stepX(i), o.y, STOP_R);
    // knob
    const ky = o.y + (pressed ? 3 : 0);
    g.fillStyle(UI.ink, UI.shadowAlpha).fillCircle(kx, o.y + 6, KNOB_R);
    g.fillStyle(UI.button, 1).fillCircle(kx, ky, KNOB_R);
    g.lineStyle(5, UI.ink, 1).strokeCircle(kx, ky, KNOB_R);
    g.fillStyle(UI.buttonSelected, 1).fillCircle(kx, ky, KNOB_R * 0.45);
    label.setText(o.labels[index]);
  };

  const setFromX = (x: number) => {
    const i = Phaser.Math.Clamp(Math.round(((x - o.x) / o.width) * (steps - 1)), 0, steps - 1);
    setIndex(i);
  };

  const setIndex = (i: number) => {
    if (i === index) return;
    index = i;
    audio.play('click');
    draw(true);
    if (!o.commitOnRelease) o.onChange(i);
  };

  const zone = scene.add
    .zone(o.x + o.width / 2, o.y, o.width + KNOB_R * 2 + 20, HIT_H)
    .setInteractive({ useHandCursor: true });
  zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
    dragging = p.id;
    draw(true);
    downX = p.x;
    downY = p.y;
    moved = false;
    if (!toggle) setFromX(designPoint(scene, p).x);
  });
  let committed = index;
  const release = () => {
    dragging = null;
    draw(false);
    if (o.commitOnRelease && index !== committed) {
      committed = index;
      o.onChange(index);
    }
  };
  const onMove = (p: Phaser.Input.Pointer) => {
    if (p.id !== dragging) return;
    if (!moved) {
      const dx = Math.abs(p.x - downX);
      const dy = Math.abs(p.y - downY);
      if (dy >= TAP_SLOP && dy > dx) {
        // scrolling, not sliding: let go (a slider that jumped on the press keeps that step)
        release();
        return;
      }
      if (toggle && dx < TAP_SLOP) return;
      moved = true;
    }
    setFromX(designPoint(scene, p).x);
  };
  const onUp = (p: Phaser.Input.Pointer) => {
    if (p.id !== dragging) return;
    if (toggle && !moved) setIndex(1 - index);
    release();
  };
  scene.input.on(Phaser.Input.Events.POINTER_MOVE, onMove);
  scene.input.on(Phaser.Input.Events.POINTER_UP, onUp);
  scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.off(Phaser.Input.Events.POINTER_MOVE, onMove);
    scene.input.off(Phaser.Input.Events.POINTER_UP, onUp);
    scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
  });

  draw(false);
  return { objects: [g, label, zone], zone };
}
