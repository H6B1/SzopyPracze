import Phaser from 'phaser';
import { ARROW_SIZE, COOP_TEX } from '../game/coopTextures';
import { TEX, WET_TINT } from '../game/textures';
import { GAME_HEIGHT, GAME_WIDTH, HELP_OPTIONS, OBSTACLE_OPTIONS, RACCOON_COLORS, TOUCH_BUTTON_SPACING, type ObstacleOption } from '../config';
import { activeObstacles, optionAvailable, saveSession, session } from '../core/session';
import { centerDesign, COVER_ALL, designPoint, onViewChange } from '../core/view';
import { audio } from '../audio/AudioEngine';
import { t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { drawPole, drawWire } from '../scene/drawProps';
import { createButton } from '../ui/Button';
import { drawPanel } from '../ui/box';
import { addIcon, ICON } from '../ui/icons';
import { createKeyHint } from '../ui/keyHint';
import { UI, UI_FONT } from '../ui/theme';

interface TutorialData {
  /** Before the first match: the last slide starts the game. Otherwise the slides were opened from the settings. */
  play?: boolean;
  /** Opened from the settings: key of the paused scene under them. */
  from?: string;
}

const PANEL_W = 1360;
const PANEL_H = 850;
const CX = GAME_WIDTH / 2;
const TOP = (GAME_HEIGHT - PANEL_H) / 2;
const BOTTOM_Y = TOP + PANEL_H - 80; // the arrows and the dots
const PICTURE_Y = TOP + 330; // middle of the pictures
const CAPTION_Y = TOP + 500; // top of the texts under them
const NOTE_Y = TOP + 675;
const SWIPE = 80; // px a finger moves sideways to turn the slide
const TURN_MS = 260;

/** Things of a slide are drawn around (x, y) into its container. */
type Put = <T extends Phaser.GameObjects.GameObject>(...objects: T[]) => T;

/** How to play, on a few slides turned with the arrows: what to do, the controls, the obstacles and the helps. */
export class TutorialScene extends Phaser.Scene {
  private play = false;
  private from = 'Menu';
  private index = 0;
  private slides: ((put: Put) => void)[] = [];
  private shown: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Tutorial');
  }

  init(data: TutorialData): void {
    this.play = !!data.play;
    this.from = data.from ?? 'Menu';
  }

  create(): void {
    const fit = () => centerDesign(this, { w: PANEL_W + 40, h: PANEL_H + 30 });
    fit();
    onViewChange(this, fit);
    this.index = 0;
    this.shown = [];
    // only what can happen in this mode and is switched on
    const on = (options: readonly ObstacleOption[]) => options.filter((o) => optionAvailable(o) && activeObstacles()[o]);
    const [hazards, helps] = [on(OBSTACLE_OPTIONS), on(HELP_OPTIONS)];
    this.slides = [(put) => this.drawSteps(put), (put) => this.drawControls(put)];
    if (hazards.length) this.slides.push((put) => this.drawEvents(put, 'tutorial.hazards', hazards, 'tutorial.crank'));
    if (helps.length) this.slides.push((put) => this.drawEvents(put, 'tutorial.helps', helps));

    // dim the scene underneath and swallow clicks outside the panel
    this.add.rectangle(CX, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    drawPanel(this.add.graphics(), CX - PANEL_W / 2, TOP, PANEL_W, PANEL_H, 30, UI.panel);
    this.show(1);

    let swipeFrom: number | null = null;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => (swipeFrom = designPoint(this, p).x));
    this.input.on(Phaser.Input.Events.POINTER_UP, (p: Phaser.Input.Pointer) => {
      const dx = swipeFrom === null ? 0 : designPoint(this, p).x - swipeFrom;
      swipeFrom = null;
      if (Math.abs(dx) > SWIPE) this.turn(dx < 0 ? 1 : -1);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const { left, right, action } = session.keys[0];
      if (e.repeat) return;
      if (e.code === 'Escape') this.leave();
      else if (e.code === 'ArrowLeft' || e.code === left) this.turn(-1);
      else if (e.code === 'ArrowRight' || e.code === right) this.turn(1);
      else if (e.code === 'Enter' || e.code === action) {
        if (this.index < this.slides.length - 1) this.turn(1);
        else this.finish();
      }
    });
  }

  private turn(by: -1 | 1): void {
    const to = this.index + by;
    if (to < 0 || to >= this.slides.length) return;
    this.index = to;
    audio.play('step');
    this.show(by);
  }

  /** Draws the current slide (it comes in from the side it was turned to) with the arrows and dots under it. */
  private show(from: -1 | 1): void {
    this.shown.forEach((o) => {
      this.tweens.killTweensOf(o);
      o.destroy();
    });
    const before = new Set(this.children.list);
    const slide = this.add.container(from * 60, 0).setAlpha(0);
    this.slides[this.index]((...objects) => {
      slide.add(objects);
      return objects[0];
    });
    this.tweens.add({ targets: slide, x: 0, alpha: 1, duration: TURN_MS, ease: 'Sine.easeOut' });

    const last = this.index === this.slides.length - 1;
    const side = PANEL_W / 2 - 60;
    if (this.index > 0) this.arrow(CX - side + 65, ICON.chevronLeft, -1);
    if (last) {
      const label = t(this.play ? 'mode.play' : 'settings.close');
      createButton(this, { x: CX + side - 150, y: BOTTOM_Y, width: 300, height: 100, label, fontSize: 44, fill: UI.accent, onClick: () => this.finish() });
    } else {
      this.arrow(CX + side - 65, ICON.chevronRight, 1);
      // the way out for those who know it already
      const label = t(this.play ? 'tutorial.skip' : 'settings.close');
      createButton(this, { x: CX + PANEL_W / 2 - 125, y: TOP + 62, width: 180, height: 64, label, fontSize: 28, onClick: () => this.finish() });
    }
    this.slides.forEach((_, i) => {
      this.add.circle(CX + (i - (this.slides.length - 1) / 2) * 44, BOTTOM_Y, i === this.index ? 12 : 9, UI.ink, i === this.index ? 1 : 0.25);
    });
    this.shown = this.children.list.filter((o) => !before.has(o));
  }

  private arrow(x: number, icon: string, by: -1 | 1): void {
    createButton(this, { x, y: BOTTOM_Y, width: 130, height: 100, label: '', icon, iconScale: 1.3, fill: by > 0 ? UI.accent : undefined, onClick: () => this.turn(by) });
  }

  /** Read or skipped: the game remembers it for this mode. */
  private finish(): void {
    session.tutorialSeen[session.mode] = true;
    saveSession();
    if (!this.play) return this.leave();
    this.scene.stop(this.from);
    this.scene.start('Game');
  }

  /** Back to where the slides were opened. */
  private leave(): void {
    if (!this.play) {
      this.scene.start('Settings', { from: this.from });
      return;
    }
    this.scene.resume(this.from);
    this.scene.stop();
  }

  private text(x: number, y: number, size: number, value: string, width = 0, color: string = UI.inkCss): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, value, { fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: 'bold', align: 'center', ...(width ? { wordWrap: { width } } : {}) })
      .setOrigin(0.5);
  }

  private title(put: Put, key: TranslationKey): void {
    put(this.text(CX, TOP + 145, 50, t(key), PANEL_W - 120, UI.titleCss));
  }

  /** The whole job in a few pictures, left to right. */
  private drawSteps(put: Put): void {
    this.title(put, 'tutorial.goal');
    const y = PICTURE_Y;
    const wet = (x: number) => {
      put(this.add.image(x - 26, y - 34, TEX.clothes('shirt')).setTint(WET_TINT).setAngle(-14).setScale(1.3));
      put(this.add.image(x + 28, y - 30, TEX.clothes('socks')).setTint(WET_TINT).setAngle(12).setScale(1.3));
    };
    const pictures: Record<string, (x: number) => void> = {
      take: (x) => {
        wet(x);
        put(this.add.image(x, y + 24, TEX.basketClean).setScale(1.7));
      },
      dirty: (x) => {
        put(this.add.image(x - 40, y + 30, TEX.clothes('pants', true)).setAngle(-70).setScale(1.5));
        put(this.add.image(x + 34, y + 34, TEX.clothes('socks', true)).setAngle(35).setScale(1.5));
        put(this.add.image(x + 4, y - 14, TEX.clothes('shirt', true)).setAngle(10).setScale(1.5));
      },
      washer: (x) => put(this.add.image(x + 10, y + 5, COOP_TEX.washer).setScale(1.25)),
      hang: (x) => {
        const g = put(this.add.graphics());
        const [left, right, top] = [x - 112, x + 112, y - 78];
        drawPole(g, left, top - 6, y + 92);
        drawPole(g, right, top - 6, y + 92);
        drawWire(g, Array.from({ length: 13 }, (_, i) => ({ x: left + ((right - left) * i) / 12, y: top + Math.sin((Math.PI * i) / 12) * 14 })));
        (['shirt', 'pants', 'socks'] as const).forEach((type, i) => put(this.add.image(x + (i - 1) * 66, top + 12, TEX.clothes(type)).setOrigin(0.5, 0)));
      },
      deliver: (x) => put(this.add.image(x, y + 10, session.mode === 'coop' ? COOP_TEX.readyBasket : TEX.crate).setScale(1.7)),
    };
    const coop = session.mode === 'coop';
    const steps = coop ? (['dirty', 'washer', 'hang', 'deliver'] as const) : (['take', 'hang', 'deliver'] as const);
    const gap = (PANEL_W - 80) / steps.length;
    steps.forEach((step, i) => {
      const x = CX + (i - (steps.length - 1) / 2) * gap;
      pictures[step](x);
      put(this.text(x, CAPTION_Y, coop ? 28 : 32, `${i + 1}. ${t(`tutorial.${step}`)}`, gap - 50).setOrigin(0.5, 0));
      if (i > 0) put(addIcon(this, x - gap / 2, y, ICON.chevronRight, 1));
    });
    put(this.text(CX, NOTE_Y, 28, t(coop ? 'tutorial.together' : 'tutorial.mud'), PANEL_W - 160).setAlpha(0.8));
  }

  /** The jumping arrow over the thing to use, and the first player's keys or buttons. */
  private drawControls(put: Put): void {
    this.title(put, 'tutorial.arrow');
    const { raccoon, controls } = session.players[0];
    const y = PICTURE_Y;
    const left = CX - PANEL_W / 4 + 10;
    const right = CX + PANEL_W / 4 - 10;
    put(this.add.image(left - 95, y + 95, TEX.raccoon(raccoon)).setOrigin(0.5, 1).setScale(1.5));
    put(this.add.image(left + 75, y + 40, session.mode === 'coop' ? COOP_TEX.readyBasket : TEX.crate).setScale(1.5));
    const arrow = put(this.add.image(left + 70, y - 65, COOP_TEX.arrow).setTint(RACCOON_COLORS[raccoon]).setScale(70 / ARROW_SIZE.w));
    this.tweens.add({ targets: arrow, y: arrow.y - 18, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeOut' });
    if (controls === 'touch') {
      const cross = 0.85;
      for (const [dx, dy, angle] of [[0, -1, 0], [1, 0, 90], [0, 1, 180], [-1, 0, -90]]) {
        put(this.add.image(right - 120 + dx * TOUCH_BUTTON_SPACING * cross, y + 10 + dy * TOUCH_BUTTON_SPACING * cross, TEX.padArrow).setAngle(angle).setScale(cross * 0.9));
      }
      put(this.add.image(right + 130, y + 10, TEX.padAction).setScale(0.95));
    } else put(createKeyHint(this, right, y + 10, 0, 1.6, PANEL_W / 2 - 100));
    put(this.text(left, CAPTION_Y, 32, t('tutorial.follow'), PANEL_W / 2 - 100).setOrigin(0.5, 0));
    put(this.text(right, CAPTION_Y, 32, t('tutorial.buttons'), PANEL_W / 2 - 100).setOrigin(0.5, 0));
  }

  /** Obstacles or helps: an icon, the name and what to do about it, in one short line each. */
  private drawEvents(put: Put, title: TranslationKey, options: ObstacleOption[], note?: TranslationKey): void {
    this.title(put, title);
    const rowH = Math.min(92, 440 / options.length);
    const middle = TOP + (note ? 415 : 440);
    const left = CX - PANEL_W / 2 + 110;
    options.forEach((option, i) => {
      const y = middle + (i - (options.length - 1) / 2) * rowH;
      put(addIcon(this, left, y, option === 'rain' ? ICON.rainOrSnow : ICON[option], 1.15));
      put(this.text(left + 65, y, 32, t(`option.${option}`)).setOrigin(0, 0.5));
      put(this.text(left + 400, y, 30, t(`info.${option}`)).setOrigin(0, 0.5).setAlpha(0.85));
    });
    if (note) put(this.text(CX, NOTE_Y, 28, t(note), PANEL_W - 160).setAlpha(0.8));
  }
}
