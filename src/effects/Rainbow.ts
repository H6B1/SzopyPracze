import Phaser from 'phaser';
import { VIEW } from '../core/view';
import { HORIZON_Y } from '../scene/layout';
import { skyY } from './Clouds';

const TEX = 'rainbow';
const DEPTH = -1.5; // in front of the clouds (else they hide most of it), behind the hills and the houses
const BAND = 17;
const COLORS = ['#e2674a', '#eb9446', '#f0c850', '#8fbf5a', '#5aa9c4', '#8f86b8'];
const TOP_Y = 45; // height of its top in the sky
const WIDTH = 0.94; // of the screen
const ALPHA = 0.85;
const FADE_MS = 1200;

/** An arch of engraved bands with long light strokes, like the clouds and the sun; the bands are equally thick all along. */
function drawTexture(scene: Phaser.Scene, w: number, h: number): void {
  if (scene.textures.exists(TEX)) scene.textures.remove(TEX);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const arch = (inset: number) => {
    c.beginPath();
    c.ellipse(w / 2, h, w / 2 - inset, h - inset, 0, Math.PI, Math.PI * 2);
    c.stroke();
  };
  COLORS.forEach((color, i) => {
    const inset = BAND * (i + 0.5) + 2;
    c.strokeStyle = color;
    c.lineWidth = BAND - 3;
    arch(inset);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 3;
    c.setLineDash([110 + i * 17, 26]);
    arch(inset - 3);
    c.setLineDash([]);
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
