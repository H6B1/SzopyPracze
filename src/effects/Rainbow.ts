import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { HORIZON_Y } from '../scene/layout';
import { skyY } from './Clouds';

const TEX = 'rainbow';
const DEPTH = -2.3; // behind the clouds, which fade away for it (see Clouds.hidden)
const BAND = 15;
const COLORS = ['#e2674a', '#eb9446', '#f0c850', '#8fbf5a', '#5aa9c4', '#8f86b8'];
const TOP_Y = 45; // height of its top in the sky
const WIDTH = 0.96; // of the screen
const ALPHA = 0.55; // only a faint one
const FADE_MS = 1500;

/** A piece of a big circle, `w` wide and `h` high: the bands have one center, so they are equally wide everywhere. */
function drawTexture(scene: Phaser.Scene, w: number, h: number): void {
  if (scene.textures.exists(TEX)) scene.textures.remove(TEX);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const r = ((w / 2) ** 2 + h ** 2) / (2 * h);
  c.lineWidth = BAND + 0.5; // no gaps between the bands
  COLORS.forEach((color, i) => {
    c.strokeStyle = color;
    c.beginPath();
    c.arc(w / 2, r, r - BAND * (i + 0.5) - 1, Math.PI, Math.PI * 2);
    c.stroke();
  });
  scene.textures.addCanvas(TEX, canvas);
}

/** The rainbow over the hills after the rain. */
export class Rainbow {
  private readonly img: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    this.img = scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 1).setDepth(DEPTH).setAlpha(0);
    this.place();
  }

  /** Spans the visible sky (again after the screen changed its shape). */
  place(): void {
    const bottom = HORIZON_Y + 60; // its ends stand behind the hills
    drawTexture(this.scene, Math.ceil((VIEW.right - VIEW.left) * WIDTH), Math.ceil(bottom - skyY(TOP_Y)));
    this.img.setTexture(TEX).setOrigin(0.5, 1).setPosition((VIEW.left + VIEW.right) / 2, bottom);
  }

  show(on: boolean): void {
    this.scene.tweens.killTweensOf(this.img);
    this.scene.tweens.add({ targets: this.img, alpha: on ? ALPHA : 0, duration: FADE_MS, ease: 'Sine.easeInOut' });
  }
}
