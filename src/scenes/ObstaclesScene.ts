import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, HELP_OPTIONS, OBSTACLE_OPTIONS, type ObstacleOption } from '../config';
import { activeObstacles, optionAvailable, saveSession, session } from '../core/session';
import { t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { createButton } from '../ui/Button';
import { addIcon, ICON } from '../ui/icons';
import { createStepper } from '../ui/Stepper';
import { centerDesign, COVER_ALL, designPoint, onViewChange } from '../core/view';
import { UI, UI_FONT } from '../ui/theme';

const PANEL_W = 1000;
const PANEL_H = 840;
const PAD = 60; // inner horizontal padding of the panel
const ROW_H = 74;
const STEPPER_W = 310;
const LIST_TOP = 110; // the scrolling list, relative to the panel top
const LIST_BOTTOM = 150; // room for the close button under the list
const SCROLL_SLOP = 10; // px a finger moves before it scrolls the list
const BAR_W = 10;

/**
 * Obstacle selector, opened from the menu: an on/off switch for every obstacle and help,
 * in a list that scrolls (drag with a finger, or the mouse wheel) when it doesn't fit.
 * Closing it restarts the menu, so the menu shows the new count.
 */
export class ObstaclesScene extends Phaser.Scene {
  constructor() {
    super('Obstacles');
  }

  create(): void {
    centerDesign(this, { w: PANEL_W + 40, h: PANEL_H + 30 });
    onViewChange(this, () => centerDesign(this, { w: PANEL_W + 40, h: PANEL_H + 30 }));
    const cx = GAME_WIDTH / 2;
    const top = (GAME_HEIGHT - PANEL_H) / 2;
    const left = cx - PANEL_W / 2 + PAD;
    const viewTop = top + LIST_TOP;
    const viewH = PANEL_H - LIST_TOP - LIST_BOTTOM;

    // dim the menu and swallow clicks outside the panel
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(UI.panel, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 30);
    g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 30);
    this.add.text(cx, top + 62, t('obstacles.title'), { fontFamily: UI_FONT, fontSize: '48px', color: UI.titleCss, fontStyle: 'bold' }).setOrigin(0.5);

    // the list: rows in a container, masked to the view and moved up and down
    const list = this.add.container(0, 0);
    const zones: Phaser.GameObjects.Zone[] = [];
    let y = viewTop + 30;
    const header = (key: TranslationKey) => {
      list.add(this.add.text(left, y, t(key), { fontFamily: UI_FONT, fontSize: '26px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0, 0.5).setAlpha(0.6));
      y += 55;
    };
    // with winter chosen, rain and puddles go by their winter names
    const winterName = (option: ObstacleOption) => (session.season !== 'winter' ? option : option === 'rain' ? 'snow' : option === 'puddles' ? 'slush' : option);
    const row = (option: ObstacleOption) => {
      list.add(addIcon(this, left + 30, y, option === 'rain' && session.season === 'winter' ? ICON.snow : ICON[option], 0.95));
      list.add(this.add.text(left + 80, y, t(`option.${winterName(option)}` as TranslationKey), { fontFamily: UI_FONT, fontSize: '32px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0, 0.5));
      const stepper = createStepper(this, {
        x: cx + PANEL_W / 2 - PAD - STEPPER_W / 2,
        y,
        width: STEPPER_W,
        height: 56,
        labels: [t('settings.off'), t('settings.on')],
        index: activeObstacles()[option] ? 1 : 0,
        onChange: (i) => {
          activeObstacles()[option] = i === 1;
          saveSession();
        },
      });
      list.add(stepper.objects);
      zones.push(...stepper.zones);
      y += ROW_H;
    };

    header('obstacles.hazards');
    OBSTACLE_OPTIONS.filter(optionAvailable).forEach(row);
    y += 10;
    header('obstacles.helps');
    HELP_OPTIONS.filter(optionAvailable).forEach(row);
    const contentH = y - ROW_H / 2 + 20 - viewTop;
    const maxScroll = Math.max(0, contentH - viewH);

    const mask = this.make.graphics({}, false).fillStyle(0xffffff, 1).fillRect(cx - PANEL_W / 2, viewTop, PANEL_W, viewH);
    list.enableFilters();
    list.filters!.external.addMask(mask);

    // scroll bar on the right edge, only when the list doesn't fit
    const bar = this.add.graphics();
    const barX = cx + PANEL_W / 2 - 26;
    const thumbH = maxScroll > 0 ? Math.max(60, (viewH * viewH) / contentH) : 0;

    let scroll = 0;
    const scrollTo = (value: number) => {
      scroll = Phaser.Math.Clamp(value, 0, maxScroll);
      list.y = -scroll;
      // switches out of view can't be pressed through the mask
      for (const z of zones) {
        const zy = z.y - scroll;
        z.input!.enabled = zy > viewTop && zy < viewTop + viewH;
      }
      bar.clear();
      if (maxScroll <= 0) return;
      bar.fillStyle(UI.ink, 0.12).fillRoundedRect(barX - BAR_W / 2, viewTop, BAR_W, viewH, BAR_W / 2);
      bar.fillStyle(UI.ink, 0.5).fillRoundedRect(barX - BAR_W / 2, viewTop + (scroll / maxScroll) * (viewH - thumbH), BAR_W, thumbH, BAR_W / 2);
    };
    scrollTo(0);

    // drag anywhere in the list (also starting on a switch: an arrow ignores a press that moves)
    let drag: { id: number; startY: number; startScroll: number; active: boolean } | null = null;
    const inView = (p: Phaser.Math.Vector2) => p.y > viewTop && p.y < viewTop + viewH && Math.abs(p.x - cx) < PANEL_W / 2;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      const at = designPoint(this, p);
      if (maxScroll > 0 && !drag && inView(at)) drag = { id: p.id, startY: at.y, startScroll: scroll, active: false };
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (!drag || p.id !== drag.id) return;
      const { y: atY } = designPoint(this, p);
      if (!drag.active && Math.abs(atY - drag.startY) < SCROLL_SLOP) return;
      drag.active = true;
      scrollTo(drag.startScroll - (atY - drag.startY));
    });
    const endDrag = (p: Phaser.Input.Pointer) => {
      if (drag && p.id === drag.id) drag = null;
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, endDrag);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, endDrag);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => scrollTo(scroll + dy));

    createButton(this, {
      x: cx,
      y: top + PANEL_H - 75,
      width: 360,
      height: 80,
      label: t('settings.close'),
      fontSize: 34,
      fill: UI.accent,
      onClick: () => this.close(),
    });
    this.input.keyboard?.on('keydown-ESC', () => this.close());
  }

  private close(): void {
    this.scene.start('Menu'); // restarts the paused menu (refreshes the count) and stops this overlay
  }
}
