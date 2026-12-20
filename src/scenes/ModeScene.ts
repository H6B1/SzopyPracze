import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, type GameMode } from '../config';
import { saveSession, session } from '../core/session';
import { TEX, WET_TINT } from '../game/textures';
import { t } from '../i18n';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { BACKDROPS, PAL } from '../scene/palette';
import { audio } from '../audio/AudioEngine';
import { DISPLAY_FONT } from '../ui/fonts';
import { LOGO_TEXTURE } from '../ui/logo';
import { applyModeTheme, UI, UI_FONT } from '../ui/theme';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const SLANT = 70; // the separator leans: x at the top = split + SLANT, at the bottom = split - SLANT
const EXPANDED = 0.8; // share of the screen for the chosen side
const MOVE_TIME = 380; // ms to slide the separator
const ENTER_TIME = 520; // ms to slide it off the screen when entering a mode
const CONTENT_W = 1250; // natural width of a side's picture; scaled to the visible part
const SEPARATOR_W = 14;

const TEX_SWEAT = 'mode-sweat';
const TEX_HEART = 'mode-heart';
const INK = PAL.outline;

const TITLE_COLORS: Record<GameMode, string> = { versus: '#e2674a', coop: '#4f95d6' };
const PILL_COLORS: Record<GameMode, number> = { versus: PAL.mustard, coop: 0x6fb6ea };

interface Side {
  mode: GameMode;
  panel: Phaser.GameObjects.Container;
  content: Phaser.GameObjects.Container;
  info: Phaser.GameObjects.Container;
}

/** First screen: choose versus or co-op. Hover (or a first tap) widens a side; a click (second tap) enters it. */
export class ModeScene extends Phaser.Scene {
  private split = W / 2;
  private focused: GameMode | null = null;
  private entering = false;
  private sides!: Record<GameMode, Side>;
  private mask!: Phaser.GameObjects.Graphics;
  private separator!: Phaser.GameObjects.Graphics;
  private tween?: Phaser.Tweens.Tween;
  private logo!: Phaser.GameObjects.Image;

  constructor() {
    super('Mode');
  }

  create(): void {
    this.split = W / 2;
    this.focused = null;
    this.entering = false;
    createModeTextures(this);

    const versus = this.createSide('versus');
    const coop = this.createSide('coop');
    this.sides = { versus, coop };
    this.drawVersus(versus.content);
    this.drawCoop(coop.content);

    // the right side is cut along the slanted separator; the left one lies underneath
    this.mask = this.make.graphics({}, false);
    coop.panel.enableFilters();
    coop.panel.filters!.external.addMask(this.mask);
    this.separator = this.add.graphics().setDepth(10);
    this.logo = this.add.image(W / 2, 6, LOGO_TEXTURE).setOrigin(0.5, 0).setScale(0.7).setDepth(20);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) this.focus(this.sideAt(p.x, p.y)); // mouse: hover widens; touch: the first tap does
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const mode = this.sideAt(p.x, p.y);
      if (this.focused === mode) this.enter(mode);
      else this.focus(mode);
    });
    const keys = this.input.keyboard;
    keys?.on('keydown-LEFT', () => this.focus('versus'));
    keys?.on('keydown-RIGHT', () => this.focus('coop'));
    const confirm = () => this.focused && this.enter(this.focused);
    keys?.on('keydown-ENTER', confirm);
    keys?.on('keydown-SPACE', confirm);

    this.layout();
  }

  update(): void {
    this.layout();
  }

  /** Which side a point is on (left of the slanted separator = versus). */
  private sideAt(x: number, y: number): GameMode {
    return x < this.split + SLANT * (1 - (2 * y) / H) ? 'versus' : 'coop';
  }

  private slideTo(split: number, duration: number, onComplete?: () => void): void {
    this.tween?.stop();
    this.tween = this.tweens.add({ targets: this, split, duration, ease: 'Cubic.easeOut', onComplete });
  }

  private focus(mode: GameMode): void {
    if (this.entering || this.focused === mode) return;
    this.focused = mode;
    this.tweens.add({ targets: this.logo, alpha: 0, duration: MOVE_TIME }); // the side's big title takes its place
    this.slideTo(mode === 'versus' ? W * EXPANDED : W * (1 - EXPANDED), MOVE_TIME);
  }

  private enter(mode: GameMode): void {
    if (this.entering) return;
    this.entering = true;
    audio.play('click');
    this.slideTo(mode === 'versus' ? W + SLANT + SEPARATOR_W : -SLANT - SEPARATOR_W, ENTER_TIME, () => {
      session.mode = mode;
      saveSession();
      applyModeTheme(mode);
      this.scene.start('Menu');
    });
  }

  /** Places both sides around the current separator: pictures centered and scaled to what is visible. */
  private layout(): void {
    const s = this.split;
    const top = s + SLANT;
    const bottom = s - SLANT;
    this.mask.clear().fillStyle(0xffffff, 1).fillPoints(
      [new Phaser.Math.Vector2(top, 0), new Phaser.Math.Vector2(W + SLANT, 0), new Phaser.Math.Vector2(W + SLANT, H), new Phaser.Math.Vector2(bottom, H)],
      true,
    );
    this.separator.clear();
    this.separator.lineStyle(SEPARATOR_W, INK, 1).lineBetween(top, -10, bottom, H + 10);
    this.separator.lineStyle(4, 0xffffff, 0.8).lineBetween(top, -10, bottom, H + 10);

    const place = (side: Side, x0: number, x1: number) => {
      const visible = Math.max(0, x1 - x0);
      side.content.setPosition((x0 + x1) / 2, H / 2 + 20).setScale(Phaser.Math.Clamp(visible / CONTENT_W, 0.32, 1.05));
      const shown = Phaser.Math.Clamp((visible - W * 0.55) / (W * 0.2), 0, 1);
      side.info.setPosition((x0 + x1) / 2, H - 150).setAlpha(this.entering ? 0 : shown);
    };
    place(this.sides.versus, 0, s);
    place(this.sides.coop, s, W);
  }

  private createSide(mode: GameMode): Side {
    const backdrop = BACKDROPS[mode];
    const g = this.make.graphics({}, false);
    drawSky(g, backdrop);
    drawHills(g, backdrop);
    const rt = this.add.renderTexture(0, 0, W, H).setOrigin(0);
    rt.draw(g);
    (rt as unknown as { render?: () => void }).render?.();
    g.destroy();

    const content = this.add.container(0, 0);
    const info = this.add.container(0, 0);
    const title = this.add
      .text(0, -380, t(`mode.${mode}`), {
        fontFamily: DISPLAY_FONT,
        fontSize: '130px',
        color: TITLE_COLORS[mode],
        stroke: UI.inkCss,
        strokeThickness: 14,
      })
      .setOrigin(0.5);
    content.add(title);
    if (mode === 'coop') content.add(this.inProgressBadge(title.width / 2 - 40, -300));

    const text = this.add
      .text(0, -30, t(`mode.${mode}Info`), {
        fontFamily: UI_FONT,
        fontSize: '40px',
        color: UI.inkCss,
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: 1100 },
      })
      .setOrigin(0.5);
    const box = this.add.graphics();
    const bw = Math.max(text.width, 700) + 80;
    const bh = text.height + 50;
    box.fillStyle(INK, UI.shadowAlpha).fillRoundedRect(-bw / 2, -30 - bh / 2 + 6, bw, bh, 26);
    box.fillStyle(mode === 'coop' ? 0xeef6fc : 0xfbf3dc, 0.95).fillRoundedRect(-bw / 2, -30 - bh / 2, bw, bh, 26);
    box.lineStyle(5, INK, 1).strokeRoundedRect(-bw / 2, -30 - bh / 2, bw, bh, 26);
    const pillY = -30 + bh / 2 + 40;
    box.fillStyle(PILL_COLORS[mode], 1).fillRoundedRect(-140, pillY - 36, 280, 72, 36);
    box.lineStyle(5, INK, 1).strokeRoundedRect(-140, pillY - 36, 280, 72, 36);
    const play = this.add
      .text(0, pillY, t('mode.play'), { fontFamily: DISPLAY_FONT, fontSize: '52px', color: UI.inkCss })
      .setOrigin(0.5);
    this.tweens.add({ targets: play, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    info.add([box, text, play]);

    const panel = this.add.container(0, 0, [rt, content, info]).setDepth(mode === 'versus' ? 0 : 1);
    return { mode, panel, content, info };
  }

  /** Tilted "work in progress" tape next to a mode title. */
  private inProgressBadge(x: number, y: number): Phaser.GameObjects.Container {
    const label = this.add.text(0, 0, t('mode.inProgress'), { fontFamily: DISPLAY_FONT, fontSize: '46px', color: UI.inkCss }).setOrigin(0.5);
    const w = label.width + 70;
    const h = 70;
    const g = this.add.graphics();
    g.fillStyle(INK, UI.shadowAlpha).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 14);
    g.fillStyle(0xffc44a, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    // hazard stripes at both ends, like a construction tape
    g.fillStyle(INK, 0.85);
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? -w / 2 + 6 : w / 2 - 30;
      for (let k = 0; k < 2; k++) {
        g.fillPoints(
          [
            new Phaser.Math.Vector2(x0 + k * 12, -h / 2 + 4),
            new Phaser.Math.Vector2(x0 + k * 12 + 7, -h / 2 + 4),
            new Phaser.Math.Vector2(x0 + k * 12 - 5, h / 2 - 4),
            new Phaser.Math.Vector2(x0 + k * 12 - 12, h / 2 - 4),
          ],
          true,
        );
      }
    }
    g.lineStyle(5, INK, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    const badge = this.add.container(x, y, [g, label]).setAngle(-8);
    this.tweens.add({ targets: badge, angle: -4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return badge;
  }

  /** Versus: raccoons racing with dripping wet laundry above their heads, sweating like in a comic. */
  private drawVersus(c: Phaser.GameObjects.Container): void {
    const types = ['shirt', 'pants', 'socks'] as const;
    [-360, 0, 360].forEach((x, i) => {
      const y = 260 + (i === 1 ? -60 : 0);
      const runner = this.add.container(x, y);
      // speed lines and dust behind
      const lines = this.add.graphics();
      lines.lineStyle(8, 0xffffff, 0.85);
      for (const [dy, len] of [[-150, 130], [-95, 170], [-40, 110]]) lines.lineBetween(-110 - len, dy, -110, dy);
      runner.add(lines);
      runner.add(this.add.ellipse(0, 0, 150, 30, INK, 0.25));
      const raccoon = this.add.image(0, 0, TEX.raccoonBig(session.players[i].raccoon)).setOrigin(0.5, 1).setScale(1.5);
      const clothes = this.add.image(0, -265, TEX.clothes(types[i])).setScale(1.9).setTint(WET_TINT);
      runner.add([raccoon, clothes]);
      runner.setRotation(0.12);
      c.add(runner);

      const phase = i * 110;
      this.tweens.add({ targets: runner, y: y - 28, duration: 170, yoyo: true, repeat: -1, delay: phase, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: runner, rotation: 0.2, duration: 340, yoyo: true, repeat: -1, delay: phase, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: clothes, angle: { from: -8, to: 8 }, duration: 260, yoyo: true, repeat: -1, delay: phase });
      this.tweens.add({ targets: lines, alpha: { from: 1, to: 0.3 }, x: -30, duration: 300, yoyo: true, repeat: -1, delay: phase });

      // comic sweat drops flying off the head, water dripping from the wet laundry
      this.time.addEvent({
        delay: 420,
        startAt: phase * 2,
        loop: true,
        callback: () => {
          const dir = Math.random() < 0.5 ? -1 : 1;
          const drop = this.add.image(dir * 60, -215, TEX_SWEAT).setScale(1.7).setRotation(dir * 0.9);
          runner.add(drop);
          this.tweens.add({
            targets: drop,
            x: dir * 150,
            y: -140,
            alpha: 0,
            duration: 650,
            ease: 'Quad.easeIn',
            onComplete: () => drop.destroy(),
          });
          const drip = this.add.image(Phaser.Math.Between(-50, 50), -225, TEX.drop).setTint(WET_TINT).setScale(0.9);
          runner.addAt(drip, 1);
          this.tweens.add({ targets: drip, y: -40, alpha: 0, duration: 600, ease: 'Quad.easeIn', onComplete: () => drip.destroy() });
        },
      });
    });
  }

  /** Co-op: smiling raccoons carrying a basket together and handing laundry up to the line, with hearts. */
  private drawCoop(c: Phaser.GameObjects.Container): void {
    // a short drying line with dry clothes on it
    const line = this.add.graphics();
    line.lineStyle(10, INK, 1).lineBetween(-560, -260, -560, 250).lineBetween(560, -260, 560, 250);
    line.lineStyle(5, PAL.wire, 1).lineBetween(-560, -235, 560, -235);
    c.add(line);
    for (const [x, type] of [[-380, 'socks'], [380, 'shirt']] as const) {
      c.add(this.add.image(x, -235, TEX.clothes(type)).setOrigin(0.5, 0.1).setScale(1.5));
    }

    const raccoon = (i: number) => TEX.raccoonBig(session.players[i].raccoon);
    const shadow = (x: number) => c.add(this.add.ellipse(x, 250, 150, 30, INK, 0.22));

    // two of them carry a full basket between them
    const pair = this.add.container(70, 250);
    shadow(-60);
    shadow(200);
    const left = this.add.image(-130, 0, raccoon(0)).setOrigin(0.5, 1).setScale(1.5);
    const right = this.add.image(130, 0, raccoon(1)).setOrigin(0.5, 1).setScale(1.5).setFlipX(true);
    const basket = this.add.container(0, -95, [
      this.add.image(-30, -40, TEX.clothes('pants')).setScale(1.2).setAngle(-12),
      this.add.image(32, -38, TEX.clothes('shirt')).setScale(1.2).setAngle(10),
      this.add.image(0, 0, TEX.basketClean).setScale(2.1),
    ]);
    pair.add([left, right, basket]);
    c.add(pair);
    this.tweens.add({ targets: pair, y: 236, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: basket, angle: { from: -3, to: 3 }, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // the third one hands a shirt up to the line
    shadow(-380);
    const helper = this.add.container(-380, 250, [
      this.add.image(0, 0, raccoon(2)).setOrigin(0.5, 1).setScale(1.5),
      this.add.image(10, -260, TEX.clothes('shirt')).setScale(1.6).setTint(WET_TINT),
    ]);
    c.add(helper);
    this.tweens.add({ targets: helper, y: 226, duration: 420, yoyo: true, repeat: -1, delay: 300, ease: 'Sine.easeOut' });

    // hearts float up between friends
    this.time.addEvent({
      delay: 700,
      loop: true,
      callback: () => {
        const x = Phaser.Math.Between(-420, 260);
        const heart = this.add.image(x, -80, TEX_HEART).setScale(0.6).setAlpha(0);
        c.add(heart);
        this.tweens.add({ targets: heart, alpha: 1, scale: 1, duration: 300 });
        this.tweens.add({
          targets: heart,
          y: -360,
          x: x + Phaser.Math.Between(-40, 40),
          duration: 1800,
          ease: 'Sine.easeOut',
          onComplete: () => heart.destroy(),
        });
        this.tweens.add({ targets: heart, alpha: 0, delay: 1300, duration: 500 });
      },
    });
  }
}

/** Comic sweat drop and a heart for the mode pictures. */
function createModeTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TEX_SWEAT)) {
    const g = scene.make.graphics({}, false);
    const r = 11;
    const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(16, 3)];
    // round bottom from one side of the tip, under the drop, to the other side
    for (let a = -Math.PI / 2 + 0.65; a <= (3 * Math.PI) / 2 - 0.65 + 0.01; a += Math.PI / 12) {
      pts.push(new Phaser.Math.Vector2(16 + Math.cos(a) * r, 26 + Math.sin(a) * r));
    }
    g.fillStyle(0x7ec3ef, 1).fillPoints(pts, true);
    g.lineStyle(3, INK, 1).strokePoints(pts, true);
    g.fillStyle(0xffffff, 0.9).fillEllipse(12, 24, 5, 8);
    g.generateTexture(TEX_SWEAT, 32, 42);
    g.destroy();
  }
  if (!scene.textures.exists(TEX_HEART)) {
    const g = scene.make.graphics({}, false);
    const pts: Phaser.Math.Vector2[] = [];
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const x = 16 * Math.sin(a) ** 3;
      const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      pts.push(new Phaser.Math.Vector2(28 + x * 1.5, 26 - y * 1.5));
    }
    g.fillStyle(0xf27a9a, 1).fillPoints(pts, true);
    g.lineStyle(4, INK, 1).strokePoints(pts, true);
    g.fillStyle(0xffffff, 0.7).fillEllipse(18, 16, 7, 10);
    g.generateTexture(TEX_HEART, 56, 54);
    g.destroy();
  }
}
