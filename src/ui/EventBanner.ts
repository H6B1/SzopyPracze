import Phaser from 'phaser';
import { HINT_H, type GameLayout } from '../scene/gameLayout';
import { addIcon } from './icons';
import { UI, UI_FONT } from './theme';

const DEPTH = 2000;
const TALL = 104;
const LOW = 76; // the title alone
const PAD = 26;
const ICON_W = 72;
const TOP = 16;
const TOP_SHARED = 104; // below the score chips
const CORNER_W = 340; // the score, the clock and the gear in the top corners
const IN_MS = 260;

/** What is happening and what it means (unless that is known already), with an icon; slides in from the top and leaves by itself. */
export class EventBanner {
  private box: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: GameLayout,
    /** Whether score chips take the middle of the top edge. */
    private readonly belowChips: boolean,
  ) {}

  /** `alert`: something bad is coming (coral frame), otherwise it's good news. */
  show(title: string, info: string | null, icon: string | null, alert: boolean, seconds: number): void {
    this.destroy();
    const { scene } = this;
    const { w, hud, safe } = this.layout;
    const H = info ? TALL : LOW;
    const x0 = icon ? ICON_W + 10 : 0;
    const style = (size: number, color: string) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold' });
    const head = scene.add.text(0, info ? -21 : 0, title, style(36, alert ? UI.titleCss : UI.inkCss)).setOrigin(0, 0.5);
    const line = scene.add.text(0, 23, info ?? '', style(27, UI.inkCss)).setOrigin(0, 0.5);
    const width = Math.max(head.width, line.width) + x0 + 2 * PAD;
    const left = -width / 2 + PAD;
    head.setX(left + x0);
    line.setX(left + x0);
    const g = scene.add.graphics();
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(-width / 2, -H / 2 + 6, width, H, 26);
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(-width / 2, -H / 2, width, H, 26);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(-width / 2, -H / 2, width, H, 26);
    g.lineStyle(4, alert ? 0xe2674a : 0x6fae7c, 1).strokeRoundedRect(-width / 2 + 6, -H / 2 + 6, width - 12, H - 12, 20);
    const sides = this.belowChips ? 40 : 2 * CORNER_W * hud;
    const scale = Math.min(hud, (w - safe.left - safe.right - sides) / width);
    const top = !this.belowChips ? TOP : this.layout.topHints ? TOP_SHARED + HINT_H : TOP_SHARED;
    const y = safe.top + top * hud + (H / 2) * scale;
    const box = (this.box = scene.add
      .container(w / 2, -H * scale, [g, head, line, ...(icon ? [addIcon(scene, left + ICON_W / 2, 0, icon, 1.1)] : [])])
      .setScale(scale)
      .setDepth(DEPTH));
    scene.tweens.add({ targets: box, y, duration: IN_MS, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: box, y: -H * scale, delay: seconds * 1000, duration: IN_MS, ease: 'Sine.easeIn', onComplete: () => this.box === box && this.destroy() });
  }

  destroy(): void {
    if (!this.box) return;
    this.scene.tweens.killTweensOf(this.box);
    this.box.destroy();
    this.box = null;
  }
}
