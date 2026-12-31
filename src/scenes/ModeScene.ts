import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, LOCKED_MODES, type ClothesType, type GameMode } from '../config';
import { saveSession, session } from '../core/session';
import { RACCOONS } from '../game/raccoons';
import { drawClothesAt } from '../game/textures';
import { t } from '../i18n';
import { BASKET_BOX, CLOUD_BOX, paintBasket, paintCloud, paintCoopRoom, paintVersusGarden, wireY } from '../art/modeBackdrops';
import { boxTexture, canvasTexture, css, dropWithScene, giveVolume, glowTexture, linear } from '../art/paint';
import { addGleam, addMotes, addSunbeams, addVignette, Parallax } from '../effects/light';
import { drawPosterRaccoon, lightPosterRaccoon, POSES, POSTER_H, POSTER_W, posterSize, type PoseName } from '../art/posterRaccoon';
import { PAL, shade } from '../scene/palette';
import { audio } from '../audio/AudioEngine';
import { setMenuMusic } from '../audio/Music';
import { DISPLAY_FONT } from '../ui/fonts';
import { logoTexture } from '../ui/logo';
import { addDlcButton } from '../ui/dlcButton';
import { addSettingsButton } from '../ui/settingsButton';
import { addIcon, ICON } from '../ui/icons';
import { centerDesign, designPoint, onViewChange, VIEW } from '../core/view';
import { applyModeTheme, UI, UI_FONT } from '../ui/theme';
import { applySeasonLook } from '../scene/season';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const SLANT = 119; // the separator leans ~12 deg: x at the top = split + SLANT, at the bottom = split - SLANT
const EXPANDED = 0.85; // share of the screen for the chosen side
const MOVE_TIME = 380; // ms to slide the separator
const ENTER_TIME = 520; // ms to slide it off the screen when entering a mode
const FROZEN_TINT = 0xb4b4b4; // the side not chosen is black and white, and dimmed this much
const FROZEN_TITLE = '#c4c4c0';
const SEPARATOR_W = 14;
const CARD_MID_Y = 560; // description cards are centered on this height and as tall as their text
const CARD_PAD = 44;
const CARD_GAP = 30; // between the text and the play pill
const CARD_FONT = 38;
const PILL_H = 72;
const CARD_INSET = 76; // clear of the zigzag
const STRIDE_MS = 140; // running frames swap
const TITLE_X: Record<GameMode, number> = { versus: W * 0.19, coop: W * 0.81 }; // clear of the logo in the middle
const TITLE_Y = 165; // a chosen side's title glides to the middle of its width
const LOGO_SCALE = 0.88;
const MARGIN = 14; // the pictures reach this far over the screen's edges

const TEX_SWEAT = 'mode-sweat';
const TEX_HEART = 'mode-heart';
const INK = PAL.outline;
const TITLE_STROKE = '#7d7872';
const TITLE_SHADE: Record<GameMode, string> = { versus: '#ffe3a0', coop: '#bfe2fa' };
const PILL_COLORS: Record<GameMode, number> = { versus: PAL.mustard, coop: 0x6fb6ea };
const LOCKED_PILL = 0xc4c4be;
const LOCKED_TEXT = '#6f706b';
const CARD_COLORS: Record<GameMode, number> = { versus: 0xfbf3dc, coop: 0xeef6fc };

interface Side {
  root: Phaser.GameObjects.Container; // everything of this side
  panel: Phaser.GameObjects.Container; // the picture, the raccoons and the card
  content: Phaser.GameObjects.Container; // the raccoons
  title: Phaser.GameObjects.Container;
  titleText: Phaser.GameObjects.Text;
  titleFill: CanvasGradient;
  play: Phaser.GameObjects.Container; // the play pill on the description card
  parallax: Parallax;
  // what moves only while the side is chosen
  effects: (Phaser.GameObjects.Image | Phaser.GameObjects.Graphics)[]; // light, dust and speed lines
  tweens: Phaser.Tweens.Tween[];
  timers: Phaser.Time.TimerEvent[];
  passing: Set<Phaser.GameObjects.GameObject>; // drops, hearts and the like
  // slow breathing: the only movement while neither side is chosen
  breathing: Phaser.Tweens.Tween[];
}

/** Irregular zigzag of the separator: [y, x offset] corners around the slanted line. */
const ZIGZAG: [number, number][] = [
  [-2000, 0], [-20, 0], [38, 22], [70, -6], [128, 40], [160, 12], [188, 30], [262, -34], [300, -10], [338, 46],
  [372, 18], [430, 28], [468, -40], [540, 8], [566, -12], [622, 44], [650, 26], [700, 52], [762, -28],
  [800, -6], [828, -44], [890, 20], [922, -2], [980, 38], [1030, -22], [1100, 0], [3000, 0],
];
const ZIGZAG_MAX = 52; // largest offset, to slide the separator fully off the screen
const zigzag = (y: number): number => {
  for (let i = 1; i < ZIGZAG.length; i++) {
    const [y1, d1] = ZIGZAG[i];
    if (y <= y1) {
      const [y0, d0] = ZIGZAG[i - 1];
      return d0 + ((d1 - d0) * (y - y0)) / (y1 - y0);
    }
  }
  return 0;
};
/** x of the separator at height y: a slanted line with an irregular zigzag. */
const sepX = (split: number, y: number) => split + SLANT * (1 - (2 * y) / H) + zigzag(y);
/** Straight slanted line (for laying out the description cards). */
const slantX = (split: number, y: number) => split + SLANT * (1 - (2 * y) / H);

/**
 * First screen: choose versus or co-op. Hover (or a first tap) widens a side to 80%, uncovering its description
 * from under the other side; a click (or a second tap) slides it over the whole screen and enters the mode.
 * To spare weak devices, a side animates fully only while chosen: before the choice both just breathe,
 * and the side not chosen is a still black and white snapshot.
 */
export class ModeScene extends Phaser.Scene {
  private split = W / 2;
  private focused: GameMode | null = null;
  private entering = false;
  private sides!: Record<GameMode, Side>;
  private mask!: Phaser.GameObjects.Graphics;
  private maskFilter?: Phaser.Filters.Mask;
  private drawnSplit = NaN; // where the separator was last drawn
  private separator!: Phaser.GameObjects.Graphics;
  private tween?: Phaser.Tweens.Tween;
  private logo!: Phaser.GameObjects.Image;
  private snapshot?: Phaser.GameObjects.RenderTexture; // stands in for the frozen side

  constructor() {
    super('Mode');
  }

  create(): void {
    applySeasonLook(null, session.mode); // the menus have no season
    setMenuMusic();
    dropWithScene(this, 'mode-', 'poster-');
    centerDesign(this);
    onViewChange(this, () => this.scene.restart());
    this.split = W / 2;
    this.focused = null;
    this.entering = false;
    this.drawnSplit = NaN;
    this.snapshot = undefined;
    createModeTextures(this);

    this.sides = {
      versus: this.createSide('versus'),
      coop: this.createSide('coop'),
    };
    this.drawVersus(this.sides.versus);
    this.drawCoop(this.sides.coop);
    this.setLively(this.sides.versus, false);
    this.setLively(this.sides.coop, false);

    // the right side is cut along the slanted separator; the left one lies underneath
    this.mask = this.make.graphics({}, false);
    this.sides.coop.root.enableFilters();
    this.maskFilter = this.sides.coop.root.filters?.external.addMask(this.mask);
    if (this.maskFilter) this.maskFilter.autoUpdate = false; // painted again only when the separator moves
    this.separator = this.add.graphics().setDepth(10);
    addSettingsButton(this);
    addDlcButton(this);
    this.logo = this.add.image(W / 2, 6, logoTexture(this)).setOrigin(0.5, 0).setScale(LOGO_SCALE).setDepth(20);
    addGleam(this, this.logo, 5500, 900);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const at = designPoint(this, p);
      const mode = this.sideAt(at.x, at.y);
      if (!p.wasTouch) this.focus(mode); // mouse: hover widens; touch: the first tap does
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length > 0) return; // the settings gear or the DLC button
      const at = designPoint(this, p);
      const mode = this.sideAt(at.x, at.y);
      if (this.focused !== mode) this.focus(mode);
      else if (LOCKED_MODES.includes(mode)) this.refuse(mode);
      else this.enter(mode);
    });
    const keys = this.input.keyboard;
    keys?.on('keydown-LEFT', () => this.focus('versus'));
    keys?.on('keydown-RIGHT', () => this.focus('coop'));
    const confirm = () => {
      if (!this.focused) return;
      if (LOCKED_MODES.includes(this.focused)) this.refuse(this.focused);
      else this.enter(this.focused);
    };
    keys?.on('keydown-ENTER', confirm);
    keys?.on('keydown-SPACE', confirm);

    this.layout();
  }

  update(time: number, delta: number): void {
    if (this.focused) this.sides[this.focused].parallax.update(time, delta);
    this.layout();
  }

  /** Which side a point is on (left of the slanted separator = versus). */
  private sideAt(x: number, y: number): GameMode {
    return x < sepX(this.split, y) ? 'versus' : 'coop';
  }

  private slideTo(split: number, duration: number, onComplete?: () => void): void {
    this.tween?.stop();
    this.tween = this.tweens.add({ targets: this, split, duration, ease: 'Cubic.easeOut', onComplete });
  }

  private focus(mode: GameMode): void {
    if (this.entering || this.focused === mode) return;
    this.focused = mode;
    this.thaw(this.sides[mode]);
    this.freeze(this.sides[mode === 'versus' ? 'coop' : 'versus']);
    this.tweens.add({ targets: this.logo, alpha: 0, duration: MOVE_TIME });
    this.slideTo(mode === 'versus' ? W * EXPANDED : W * (1 - EXPANDED), MOVE_TIME);
  }

  /** Turns on or off everything that moves on a side, except the breathing. */
  private setLively(side: Side, lively: boolean): void {
    const tweens = [...side.tweens, ...side.effects.flatMap((effect) => this.tweens.getTweensOf(effect))];
    for (const tween of tweens) {
      if (lively) tween.resume();
      else tween.pause();
    }
    for (const timer of side.timers) timer.paused = !lively;
    for (const effect of side.effects) effect.setVisible(lively);
    if (lively) return;
    for (const o of side.passing) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
  }

  /** Stops a side and covers it with a black and white picture of itself, which costs far less to draw. */
  private freeze(side: Side): void {
    this.setLively(side, false);
    side.breathing.forEach((tween) => tween.pause());
    side.titleText.setFill(FROZEN_TITLE);

    const [w, h] = [Math.ceil(VIEW.right - VIEW.left), Math.ceil(VIEW.bottom - VIEW.top)];
    const shot = (this.snapshot ??= this.add.renderTexture(VIEW.left, VIEW.top, w, h).setOrigin(0));
    shot.camera.setScroll(VIEW.left, VIEW.top);
    side.panel.setVisible(true).enableFilters();
    const colors = side.panel.filters!.internal.addColorMatrix();
    colors.colorMatrix.grayscale(1);
    shot.clear().draw(side.panel).render();
    side.panel.filters!.internal.remove(colors);

    side.root.addAt(shot, 1); // above the picture, below the title
    shot.setTint(FROZEN_TINT).setAlpha(0).setVisible(true);
    this.tweens.add({ targets: shot, alpha: 1, duration: MOVE_TIME, onComplete: () => side.panel.setVisible(false) });
  }

  /** Brings the chosen side back to life. */
  private thaw(side: Side): void {
    if (this.snapshot) {
      this.tweens.killTweensOf(this.snapshot);
      this.snapshot.setVisible(false);
    }
    side.panel.setVisible(true);
    side.titleText.setFill(side.titleFill);
    side.breathing.forEach((tween) => tween.resume());
    this.setLively(side, true);
  }

  /** Something short-lived on a side; it is removed at once when the side stops. */
  private passing<T extends Phaser.GameObjects.GameObject>(side: Side, o: T): T {
    side.passing.add(o);
    o.once(Phaser.GameObjects.Events.DESTROY, () => side.passing.delete(o));
    return o;
  }

  /** A locked mode can be looked at, but its locked play button just shakes. */
  private refuse(mode: GameMode): void {
    const play = this.sides[mode].play;
    if (this.tweens.isTweening(play)) return;
    audio.play('click');
    this.tweens.add({ targets: play, angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => play.setAngle(0) });
  }

  private enter(mode: GameMode): void {
    if (this.entering) return;
    this.entering = true;
    audio.play('click');
    const reach = SLANT * ((VIEW.bottom - VIEW.top) / H) + ZIGZAG_MAX + SEPARATOR_W;
    this.slideTo(mode === 'versus' ? VIEW.right + reach : VIEW.left - reach, ENTER_TIME, () => {
      session.mode = mode;
      saveSession();
      applyModeTheme(mode);
      this.scene.start('Menu');
    });
  }

  /** Moves the separator; the squeezed side stays where it is, partly covered. */
  private layout(): void {
    const s = this.split;
    if (s === this.drawnSplit) return;
    this.drawnSplit = s;
    if (this.maskFilter) this.maskFilter.needsUpdate = true;
    this.mask.clear().fillStyle(0xffffff, 1).fillPoints(
      [
        ...ZIGZAG.map(([y]) => new Phaser.Math.Vector2(sepX(s, y), y)),
        new Phaser.Math.Vector2(VIEW.right + SLANT + 200, VIEW.bottom + 100),
        new Phaser.Math.Vector2(VIEW.right + SLANT + 200, VIEW.top - 100),
      ],
      true,
    );
    this.separator.clear();
    const line = ZIGZAG.map(([y]) => new Phaser.Math.Vector2(sepX(s, y), y));
    this.separator.lineStyle(SEPARATOR_W, INK, 1).strokePoints(line, false, false);
    this.separator.lineStyle(4, 0xffffff, 0.8).strokePoints(line, false, false);

    const squeezed = (amount: number) => Math.min(1, Math.max(0, amount) / (W * (EXPANDED - 0.5)));
    // the widened side's title moves to the middle of what is visible of it
    const edge = slantX(s, TITLE_Y);
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    this.sides.versus.title.x = lerp(TITLE_X.versus, edge / 2, squeezed(s - W / 2));
    this.sides.coop.title.x = lerp(TITLE_X.coop, (edge + W) / 2, squeezed(W / 2 - s));
  }

  /** The painted picture of a side, as big as the screen (and a little more: it moves against the mouse). */
  private backdrop(mode: GameMode): Phaser.GameObjects.Image {
    const e = { left: Math.floor(VIEW.left) - MARGIN, top: Math.floor(VIEW.top) - MARGIN, right: Math.ceil(VIEW.right) + MARGIN, bottom: Math.ceil(VIEW.bottom) + MARGIN };
    const [w, h] = [e.right - e.left, e.bottom - e.top];
    const key = `mode-backdrop-${mode}`;
    if (this.textures.exists(key)) {
      const old = this.textures.get(key).getSourceImage();
      if (old.width !== w || old.height !== h) this.textures.remove(key); // the screen has changed its shape
    }
    canvasTexture(this, key, w, h, (c) => {
      c.translate(-e.left, -e.top);
      (mode === 'versus' ? paintVersusGarden : paintCoopRoom)(c, e);
    });
    return this.add.image(e.left, e.top, key).setOrigin(0);
  }

  private createSide(mode: GameMode): Side {
    const picture = this.backdrop(mode);
    const parallax = new Parallax(this);
    parallax.add(picture, 10);

    // big white title with a grey border, over this side's half
    const titleX = mode === 'versus' ? TITLE_X.versus : TITLE_X.coop;
    const titleText = this.add
      .text(0, 0, t(`mode.${mode}`), { fontFamily: DISPLAY_FONT, fontSize: '96px', color: '#ffffff', stroke: TITLE_STROKE, strokeThickness: 15, padding: { x: 10, top: 6, bottom: 24 } })
      .setOrigin(0.5)
      .setShadow(0, 7, 'rgba(36, 64, 30, 0.4)', 6, true, true);
    const shine = titleText.context.createLinearGradient(0, 20, 0, titleText.height - 20);
    shine.addColorStop(0.35, '#ffffff');
    shine.addColorStop(1, TITLE_SHADE[mode]);
    titleText.setFill(shine);
    const title = this.add.container(titleX, TITLE_Y, [titleText]);
    const content = this.add.container(0, 0);
    parallax.add(content, 22);
    const warm = mode === 'versus' ? 0xfff0b8 : 0xffedc4;
    // the co-op side is masked, and Phaser loses what a masked container draws before a child that adds its light
    const dust = mode === 'versus' ? [...addSunbeams(this, warm, 0.42), ...addMotes(this, warm, 18)] : addMotes(this, 0xfffaea, 18, Phaser.BlendModes.NORMAL);
    const light = [...dust, addVignette(this, 0.2)];

    const { card, play } = this.descriptionCard(mode);
    const panel = this.add.container(0, 0, [picture, content, ...light, card]);
    const root = this.add.container(0, 0, [panel, title]).setDepth(mode === 'versus' ? 0 : 1);
    const tweens: Phaser.Tweens.Tween[] = [];
    if (!LOCKED_MODES.includes(mode)) {
      const label = play.getAt(1);
      tweens.push(this.tweens.add({ targets: label, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
    // the vignette stays: it is a still picture
    return { root, panel, content, title, titleText, titleFill: shine, play, parallax, effects: dust, tweens, timers: [], passing: new Set(), breathing: [] };
  }

  /**
   * The mode's description on a card that lies in the strip uncovered when this side widens
   * (under the other side until then), slanted like the separator.
   */
  private descriptionCard(mode: GameMode): { card: Phaser.GameObjects.Container; play: Phaser.GameObjects.Container } {
    const [from, to] = mode === 'versus' ? [W / 2, W * EXPANDED] : [W * (1 - EXPANDED), W / 2];
    const axis = (y: number) => slantX((from + to) / 2, y); // the card's slanted middle line
    const room = to - from - CARD_INSET * 2 - CARD_PAD * 2; // widest line that fits

    // hand-balanced lines (one per "\n" in the text), each centered on the slanted axis
    const lines = t(`mode.${mode}Info`)
      .split('\n')
      .map((line) => this.add.text(0, 0, line, { fontFamily: UI_FONT, fontSize: `${CARD_FONT}px`, color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5));
    const widest = Math.max(...lines.map((l) => l.width));
    if (widest > room) lines.forEach((l) => l.setScale(room / widest));
    const lineH = CARD_FONT * 1.3;
    const height = CARD_PAD * 2 + lines.length * lineH + CARD_GAP + PILL_H;
    const top = CARD_MID_Y - height / 2;
    const bottom = top + height;
    lines.forEach((l, k) => {
      const y = top + CARD_PAD + lineH * (k + 0.5);
      l.setPosition(axis(y), y);
    });

    const corners = [
      [slantX(from, top) + CARD_INSET, top],
      [slantX(to, top) - CARD_INSET, top],
      [slantX(to, bottom) - CARD_INSET, bottom],
      [slantX(from, bottom) + CARD_INSET, bottom],
    ].map(([x, y]) => new Phaser.Math.Vector2(x, y));
    const pad = 40;
    const [boxX, boxY] = [Math.min(...corners.map((c) => c.x)) - pad, top - pad];
    const key = `mode-card-${mode}-${Math.round(height)}`;
    canvasTexture(this, key, Math.max(...corners.map((c) => c.x)) + pad - boxX, height + pad * 2, (c) => {
      c.translate(-boxX, -boxY);
      const outline = () => {
        c.beginPath();
        for (const p of corners) c.lineTo(p.x, p.y);
        c.closePath();
      };
      outline();
      c.save();
      c.shadowColor = css(0x14283c, 0.5);
      c.shadowBlur = 26;
      c.shadowOffsetY = 12;
      c.fillStyle = linear(c, 0, top, 0, bottom, [[0, '#ffffff'], [0.4, css(CARD_COLORS[mode])], [1, css(shade(CARD_COLORS[mode], 0.9))]]);
      c.fill();
      c.restore();
      c.lineJoin = 'round';
      c.lineWidth = 5;
      c.strokeStyle = css(INK);
      c.stroke();
    });
    const paper = this.add.image(boxX, boxY, key).setOrigin(0);

    // the play pill on the same axis: pulsing, or greyed out with a padlock while the mode is locked
    const pillY = bottom - CARD_PAD - PILL_H / 2;
    const locked = LOCKED_MODES.includes(mode);
    const pill = this.add.image(0, 0, boxTexture(this, { w: 260, h: PILL_H, radius: PILL_H / 2, fill: locked ? LOCKED_PILL : PILL_COLORS[mode], ink: INK, border: 5, drop: 6, blur: 6, sharpness: 2 })).setScale(0.5);
    const label = this.add
      .text(locked ? 28 : 0, 0, t('mode.play'), { fontFamily: DISPLAY_FONT, fontSize: '52px', color: locked ? LOCKED_TEXT : UI.inkCss })
      .setOrigin(0.5);
    const play = this.add.container(axis(pillY), pillY, [pill, label]);
    if (locked) play.add(addIcon(this, -62, -4, ICON.lock, 0.8));
    return { card: this.add.container(0, 0, [paper, ...lines, play]), play };
  }

  /** Bakes a poster raccoon of a player in a pose (once per raccoon, pose and size). */
  private poster(player: number, pose: PoseName, scale: number): string {
    const raccoon = session.players[player].raccoon;
    const key = `poster-${raccoon}-${pose}-${scale}`;
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      drawPosterRaccoon(g, RACCOONS[raccoon], POSES[pose], scale);
      const { w, h } = posterSize(scale);
      g.generateTexture(key, w, h);
      g.destroy();
      lightPosterRaccoon(this, key, scale);
    }
    return key;
  }

  /** Big piece of clothing as its own texture (sharp at any size). */
  private bigClothes(type: ClothesType, scale: number, wet: boolean): string {
    const key = `mode-clothes-${type}-${scale}-${wet ? 'wet' : 'dry'}`;
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      const size = Math.ceil(76 * scale);
      drawClothesAt(g, type, size / 2, size / 2, scale, 0, wet);
      g.generateTexture(key, size, size);
      g.destroy();
      giveVolume(this, key, Math.round(5 * scale), [{ x: size * 0.35, y: size * 0.3, r: size * 0.45, alpha: 0.45 }]);
    }
    return key;
  }

  /** Soft shadow on the ground. */
  private shadow(x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
    return this.add.image(x, y, glowTexture(this)).setTint(0x14283c).setDisplaySize(w, h).setAlpha(0.5);
  }

  /** What moves in the garden besides the raccoons: clouds, laundry on the line; and the laundry dropped on the way. */
  private dressGarden(side: Side): void {
    const c = side.content;
    const cloud = canvasTexture(this, 'puffy-cloud', CLOUD_BOX.w, CLOUD_BOX.h, (ctx) => paintCloud(ctx, 0xb9dbe6));
    for (const [x, y, scale, time] of [[150, 130, 0.75, 26000], [640, 215, 0.5, 34000], [1330, 120, 0.85, 30000], [1720, 230, 0.55, 38000]]) {
      const puff = this.add.image(x, y, cloud).setScale(scale).setAlpha(0.95);
      c.add(puff);
      side.tweens.push(this.tweens.add({ targets: puff, x: x + 130, duration: time, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
    for (const [type, x] of [['socks', 215], ['shirt', 560], ['pants', 800], ['socks', 1010], ['shirt', 1230], ['pants', 1470], ['shirt', 1700]] as const) {
      const y = wireY(x);
      const hung = this.add.image(x, y - 6, this.bigClothes(type, 1.7, false)).setOrigin(0.5, 0.12).setAngle(-3);
      const peg = this.add.rectangle(x, y, 9, 24, PAL.mustard).setStrokeStyle(3, INK);
      c.add([hung, peg]);
      side.tweens.push(this.tweens.add({ targets: hung, angle: 4, duration: 1500 + (x % 7) * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
    for (const [type, x, y, scale, angle] of [
      ['socks', 1240, 720, 1.2, 50],
      ['shirt', 1600, 770, 1.7, -28],
      ['pants', 1080, 900, 2, 74],
      ['socks', 1760, 990, 2.3, -17],
      ['shirt', 1350, 1010, 2.4, 20],
    ] as const) {
      c.add([this.shadow(x + 6, y + 22 * scale, 100 * scale, 34 * scale), this.add.image(x, y, this.bigClothes(type, scale, false)).setAngle(angle)]);
    }
  }

  /** Versus: raccoons running across the garden in a panic, holding dripping laundry, sweating. */
  private drawVersus(side: Side): void {
    const c = side.content;
    const runners: { player: number; x: number; feet: number; scale: number; poses: [PoseName, PoseName]; carry: ClothesType; hold: 'up' | 'armful' | 'flag' }[] = [
      { player: 3, x: W * 0.225, feet: 705, scale: 0.75, poses: ['runCarryA', 'runCarryB'], carry: 'shirt', hold: 'armful' },
      { player: 2, x: W * 0.45, feet: 705, scale: 0.8, poses: ['runFlagA', 'runFlagB'], carry: 'socks', hold: 'flag' },
      { player: 1, x: W * 0.115, feet: 960, scale: 1.3, poses: ['runCarryA', 'runCarryB'], carry: 'pants', hold: 'armful' },
      { player: 0, x: W * 0.32, feet: 1050, scale: 1.5, poses: ['runUpA', 'runUpB'], carry: 'shirt', hold: 'up' },
    ];
    this.dressGarden(side);
    const trails = this.add.container(0, 0); // speed lines stay behind every runner
    c.add(trails);
    runners.filter((r) => r.player < Math.max(2, session.playerCount)).forEach((r, i) => {
      const runner = this.add.container(r.x, r.feet).setRotation(0.08);
      const s = r.scale;
      const frames = r.poses.map((p) => this.poster(r.player, p, s));

      const lines = this.add.graphics({ x: r.x, y: r.feet });
      lines.fillStyle(0xffffff, 0.75);
      for (const [dy, len] of [[-330, 130], [-250, 190], [-150, 120]]) lines.fillTriangle((-115 - len) * s, dy * s, -115 * s, (dy - 5) * s, -115 * s, (dy + 5) * s);
      trails.add(lines);
      side.effects.push(lines);
      runner.add(this.shadow(0, 6 * s, 250 * s, 46 * s));
      const body = this.add.image(0, 0, frames[0]).setOrigin(0.5, 1);
      runner.add(body);

      // laundry: held up over the head, carried as an armful, or waved behind like a flag
      const hand = POSES[r.poses[0]].handL;
      const handX = (hand[0] - POSTER_W / 2) * s;
      const handY = -(POSTER_H - hand[1]) * s;
      const clothes = this.add.image(0, 0, this.bigClothes(r.carry, (r.hold === 'armful' ? 2 : r.hold === 'flag' ? 2.3 : 2.2) * s, true));
      if (r.hold === 'up') clothes.setPosition(0, handY - 46 * s);
      if (r.hold === 'armful') clothes.setPosition(0, handY + 10 * s).setAngle(80);
      if (r.hold === 'flag') clothes.setOrigin(0.5, 0.1).setPosition(handX, handY).setAngle(118); // collar in the paw, streaming back and up
      runner.add(clothes);
      c.add(runner);

      let frame = 0;
      side.timers.push(this.time.addEvent({ delay: STRIDE_MS, loop: true, callback: () => body.setTexture(frames[(frame = 1 - frame)]) }));
      const delay = i * 90;
      side.breathing.push(this.tweens.add({ targets: body, scaleY: 1.025, duration: 900, yoyo: true, repeat: -1, delay: i * 300, ease: 'Sine.easeInOut' }));
      side.tweens.push(
        this.tweens.add({ targets: runner, y: r.feet - 26 * s, duration: STRIDE_MS, yoyo: true, repeat: -1, delay, ease: 'Sine.easeOut' }),
        this.tweens.add({ targets: runner, rotation: 0.14, duration: STRIDE_MS * 2, yoyo: true, repeat: -1, delay, ease: 'Sine.easeInOut' }),
        this.tweens.add({ targets: clothes, angle: clothes.angle + (r.hold === 'flag' ? 16 : 7), duration: STRIDE_MS, yoyo: true, repeat: -1, delay }),
      );
      this.tweens.add({ targets: lines, alpha: { from: 1, to: 0.35 }, x: r.x - 40 * s, duration: STRIDE_MS * 2, yoyo: true, repeat: -1, delay });

      // comic sweat drops off the head, water dripping from the laundry, dust from the feet
      const headX = (130 - POSTER_W / 2) * s;
      const headY = -(POSTER_H - 100) * s;
      side.timers.push(this.time.addEvent({
        delay: 300,
        startAt: delay * 2,
        loop: true,
        callback: () => {
          const dir = Math.random() < 0.6 ? -1 : 1;
          const drop = this.passing(side, this.add.image(headX + dir * 80 * s, headY, TEX_SWEAT).setScale(1.5 * s).setRotation(dir * 0.9));
          runner.add(drop);
          this.tweens.add({ targets: drop, x: headX + dir * 190 * s, y: headY + 70 * s, alpha: 0, duration: 650, ease: 'Quad.easeIn', onComplete: () => drop.destroy() });
          const drip = this.passing(side, this.add.circle(clothes.x + Phaser.Math.Between(-60, 60) * s - (r.hold === 'flag' ? 120 * s : 0), clothes.y + 50 * s, 7 * s, 0x7ec3ef).setStrokeStyle(2, INK));
          runner.addAt(drip, 1);
          this.tweens.add({ targets: drip, y: drip.y + 160 * s, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => drip.destroy() });
          const dust = this.passing(side, this.add.image(-60 * s, 0, glowTexture(this)).setTint(0xf6efd6).setScale(0.24 * s).setAlpha(0.85));
          runner.addAt(dust, 1);
          this.tweens.add({ targets: dust, x: -220 * s, y: -34 * s, scale: 0.55 * s, alpha: 0, duration: 600, onComplete: () => dust.destroy() });
        },
      }));
    });
  }

  /** Co-op: smiling raccoons at home, folding a big towel together, hearts floating up. */
  private drawCoop(side: Side): void {
    const c = side.content;
    const s = 1.35;
    const feet = 1035;
    const xs = [W * 0.592, W * 0.908];
    const reach = (POSES.holdSheet.handR[0] - POSTER_W / 2) * s;
    const handY = feet - (POSTER_H - POSES.holdSheet.handR[1]) * s;
    const [x0, x1] = [xs[0] + reach, xs[1] - reach];

    // the towel they hold between them, swaying a little
    const tw = x1 - x0;
    const drop = 175;
    const pad = 12;
    const texture = canvasTexture(this, `mode-towel-${Math.round(tw)}`, tw + pad * 2, drop + 90, (ctx) => {
      ctx.translate(pad, pad);
      const top = (k: number) => 34 * Math.sin(Math.PI * k);
      const hem = (k: number) => top(k) + drop + 9 * Math.sin(k * Math.PI * 5);
      const strip = (upper: (k: number) => number, lower: (k: number) => number) => {
        ctx.beginPath();
        for (let k = 0; k <= 1.001; k += 0.04) ctx.lineTo(tw * k, upper(k));
        for (let k = 1; k >= -0.001; k -= 0.04) ctx.lineTo(tw * k, lower(k));
        ctx.closePath();
      };
      ctx.strokeStyle = css(INK); // fringe
      ctx.lineWidth = 4;
      for (let k = 0.03; k < 1; k += 0.06) {
        ctx.beginPath();
        ctx.moveTo(tw * k, hem(k));
        ctx.lineTo(tw * k - 2, hem(k) + 17);
        ctx.stroke();
      }
      strip(top, hem);
      ctx.fillStyle = linear(ctx, 0, 0, 0, drop + 30, [[0, '#ffffff'], [1, '#ece2cf']]);
      ctx.fill();
      for (const [at, thick, color] of [[48, 16, PAL.coral], [76, 16, PAL.coral], [drop - 44, 20, 0x6fb6ea]] as const) {
        strip((k) => top(k) + at, (k) => top(k) + at + thick);
        ctx.fillStyle = css(color);
        ctx.fill();
      }
      strip(top, hem);
      const folds = ctx.createLinearGradient(0, 0, tw, 26);
      for (let k = 0; k <= 10; k++) folds.addColorStop(k / 10, k % 2 ? 'rgba(60,50,90,0.2)' : 'rgba(255,255,255,0.25)');
      ctx.fillStyle = folds;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.stroke();
    });
    const towel = this.add.image(x0 - pad, handY - pad, texture).setOrigin(0);
    side.tweens.push(this.tweens.add({ targets: towel, y: towel.y + 10, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));

    // a basket of clean laundry at their feet
    const basket = this.add.container((x0 + x1) / 2, feet + 6, [
      this.add.image(-62, -128, this.bigClothes('shirt', 1.7, false)).setAngle(-14),
      this.add.image(66, -126, this.bigClothes('socks', 1.7, false)).setAngle(18),
    ]);
    const wicker = canvasTexture(this, 'mode-basket', BASKET_BOX.w, BASKET_BOX.h, paintBasket);
    basket.add(this.add.image(0, 24, wicker).setOrigin(0.5, 1));
    // the third and the fourth friend peek out of the basket, waving
    for (let i = 2; i < session.coopPlayerCount; i++) {
      const x = session.coopPlayerCount > 3 ? (i - 2.5) * 134 : 0;
      const kid = this.add.image(x, -40, this.poster(i, 'holdSheet', 0.68)).setOrigin(0.5, 1).setFlipX(i === 2 && x !== 0);
      basket.addAt(kid, 0);
      side.tweens.push(this.tweens.add({ targets: kid, y: -60, duration: 700, delay: (i - 2) * 350, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
    xs.forEach((x, i) => {
      c.add(this.shadow(x, feet + 4, 270, 50));
      const friend = this.add.image(x, feet, this.poster(i, 'holdSheet', s)).setOrigin(0.5, 1).setFlipX(i === 1);
      c.add(friend);
      side.breathing.push(this.tweens.add({ targets: friend, scaleY: 1.025, duration: 900, yoyo: true, repeat: -1, delay: i * 450, ease: 'Sine.easeInOut' }));
    });
    c.add(towel); // in front of the friends: they hold its top corners
    c.add(basket);

    // hearts float up between the friends
    side.timers.push(this.time.addEvent({
      delay: 600,
      loop: true,
      callback: () => {
        const x = Phaser.Math.Between(x0 - 120, x1 + 120);
        const heart = this.passing(side, this.add.image(x, handY - 60, TEX_HEART).setScale(0.8).setAlpha(0));
        c.add(heart);
        this.tweens.add({ targets: heart, alpha: 1, scale: 1.4, duration: 300 });
        this.tweens.add({ targets: heart, y: handY - 380, x: x + Phaser.Math.Between(-60, 60), duration: 2000, ease: 'Sine.easeOut', onComplete: () => heart.destroy() });
        this.tweens.add({ targets: heart, alpha: 0, delay: 1500, duration: 500 });
      },
    }));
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
