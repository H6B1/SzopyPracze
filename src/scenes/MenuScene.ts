import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { setMenuMusic } from '../audio/Music';
import {
  GAME_WIDTH,
  COOP_PLAYER_OPTIONS,
  MATCH_DURATIONS_MIN,
  PLAYER_OPTIONS,
  RACCOON_COUNT,
  RACCOON_COLORS,
  SEASON_CHOICES,
  TEMPO_OPTIONS,
  type GameMode,
  type ObstacleOption,
  type Season,
  type SeasonChoice,
} from '../config';
import { raccoonName, t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { TEX } from '../game/textures';
import { activeObstacles, activePlayerCount, optionAvailable, saveSession, session } from '../core/session';
import { createButton } from '../ui/Button';
import { ICON } from '../ui/icons';
import { createKeyHint } from '../ui/keyHint';
import { replaceKey, type PickedKey } from '../ui/keyPick';
import { createStepper } from '../ui/Stepper';
import { centerDesign, onViewChange, VIEW } from '../core/view';
import { UI, UI_FONT } from '../ui/theme';
import { Clouds, type CloudState } from '../effects/Clouds';
import { addFade, addGleam, addMotes, addPulse, addSunbeams, addVignette, Parallax, riseIn } from '../effects/menuLight';
import { glowTexture } from '../art/paint';
import { HORIZON_Y } from '../scene/layout';
import { addCard } from '../ui/box';
import { SeasonDrift, type DriftState } from '../effects/SeasonDrift';
import { bakeStatic } from '../scene/bake';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { addSettingsButton } from '../ui/settingsButton';
import { logoTexture } from '../ui/logo';
import { createTape } from '../ui/tape';
import { applySeasonLook } from '../scene/season';

const FONT = UI_FONT;
const DARK = UI.inkCss;
const LABEL_FONT = 32; // names of the options
const VALUE_FONT = 30; // their values
const GAP = 24; // between the cards
// the option card: two columns of three rows
const CARD = { x: 200, y: 196, w: 1520, h: 264 };
const ROW_Y = [254, 328, 402];
const CONTROL_H = 60;
const LEFT = { label: 250, control: 710, w: 400 }; // left edge of the labels, center and width of the controls
const RIGHT = { label: 1010, right: 1670 };
const PANEL = { w: 540, gap: 40, narrow: { w: 440, gap: 28 }, y: CARD.y + CARD.h + GAP, h: 472 };
const START_H = 84;
const OVERSCAN = 1.035; // moving hills are this much bigger than the screen
const HILL_DEPTHS = [-1.6, -1.5, -1.4]; // far to near
/** Color of the light in every season, and how strong the sunbeams are. */
const LIGHT: Record<SeasonChoice, { tint: number; beams: number }> = {
  random: { tint: 0xfff2cc, beams: 0.5 },
  spring: { tint: 0xfff0d8, beams: 0.5 },
  summer: { tint: 0xffe7a0, beams: 0.75 },
  autumn: { tint: 0xffcf94, beams: 0.6 },
  winter: { tint: 0xeaf5ff, beams: 0.4 },
};
const SEASON_FADE_MS = 600; // from one season's backdrop to another's

/** Changing a key in a player's panel: which one waits for its replacement, and what to tell that player. */
interface KeyPick {
  picked?: PickedKey;
  message?: TranslationKey;
  player?: number; // whose panel shows the message
}

export class MenuScene extends Phaser.Scene {
  private clouds!: Clouds;
  /** Cloud layout kept across scene restarts (the menu restarts on every option change). */
  private static cloudState?: CloudState[];
  private drift!: SeasonDrift;
  private parallax!: Parallax;
  /** The scene restarts to show a change: no entrance animation. */
  private redraw = false;
  private static driftState?: DriftState;
  /** Whose season the backdrop shows, to fade over from it when another one is chosen. */
  private static shown?: { season: Season | null; mode: GameMode };

  private keyPick: KeyPick = {}; // for the next create() only

  constructor() {
    super('Menu');
  }

  create(): void {
    setMenuMusic();
    centerDesign(this);
    onViewChange(this, () => this.restart());
    this.drawBackground();
    const options = this.children.length - 2; // the option card, its middle line and all that stands on it come next

    const logo = this.add.image(GAME_WIDTH / 2, 4, logoTexture(this)).setOrigin(0.5, 0).setScale(0.8).setDepth(5); // above the option card: the tail may overlap it
    addGleam(this, logo, 6500, 800);

    // back to the mode choice, and the chosen mode on a tape in the corner
    createButton(this, { x: VIEW.left + 75, y: VIEW.top + 70, width: 110, height: 90, label: '', icon: ICON.arrowBack, onClick: () => this.scene.start('Mode') });
    // the mode on a tape stuck to the start of the logo, clear of the tail at its end
    const tape = createTape(this, 0, 0, t(`mode.${session.mode}`), 36, -15).setDepth(6);
    tape.setPosition(logo.x - logo.displayWidth / 2 - tape.getBounds().width / 2 + 40, 134);
    const coop = session.mode === 'coop';
    this.stepperRow(t('menu.players'), ROW_Y[0], coop ? COOP_PLAYER_OPTIONS : PLAYER_OPTIONS, (n) => t(`players.${n}` as TranslationKey), activePlayerCount(), (n) => {
      this.change(() => {
        if (coop) session.coopPlayerCount = n;
        else session.playerCount = n;
      });
    });
    this.stepperRow(t('menu.duration'), ROW_Y[1], [...MATCH_DURATIONS_MIN], (n) => t('menu.minutes', { n }), session.durationMin, (n) => {
      session.durationMin = n;
      saveSession();
    });
    const tempos = TEMPO_OPTIONS as readonly number[];
    this.stepperRow(t('menu.difficulty'), ROW_Y[2], tempos, (n) => t(`difficulty.${tempos.indexOf(n)}` as TranslationKey), session.tempo, (n) => {
      session.tempo = n;
      saveSession();
    });

    this.drawSeasons();
    this.drawObstaclesButton();
    if (!this.redraw) riseIn(this, this.children.list.slice(options), 60);
    const pick = this.keyPick;
    this.keyPick = {};
    this.drawPlayerPanels(pick);
    if (pick.picked) this.waitForKey(pick.picked);
    addSettingsButton(this);
    this.add
      .text(VIEW.right - 20, VIEW.bottom - 16, `v${__APP_VERSION__}`, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: DARK, strokeThickness: 4 })
      .setOrigin(1, 1)
      .setAlpha(0.8);

    const bottom = this.children.length;
    const startY = PANEL.y + PANEL.h + GAP + START_H / 2;
    addPulse(this, GAME_WIDTH / 2, startY, 860, 260, LIGHT[session.season].tint).setDepth(-0.1);
    const start = createButton(this, {
      x: GAME_WIDTH / 2,
      y: startY,
      width: 520,
      height: START_H,
      label: t('menu.start'),
      fontSize: 54,
      fill: UI.accent,
      onClick: () => {
        saveSession();
        this.scene.start('Game', { ask: true });
      },
    });
    addGleam(this, start, 3600, 1500, 0.6);
    if (!this.redraw) riseIn(this, this.children.list.slice(bottom), 420);
    this.redraw = false;
  }

  /**
   * Same backdrop as the game in the chosen season, but in moving layers with light on it: baked sky and hills,
   * clouds between them, sunbeams, and petals, leaves or snow in the air.
   */
  private drawBackground(): void {
    this.parallax = new Parallax(this);
    const season = session.season === 'random' ? null : session.season;
    const before = MenuScene.shown;
    if (before && before.mode === session.mode && before.season !== season) {
      // the previous season lies over the new one and fades away
      applySeasonLook(before.season, before.mode);
      const old = this.drawLandscape(0.01);
      this.tweens.add({ targets: old, alpha: 0, duration: SEASON_FADE_MS, ease: 'Sine.easeInOut', onComplete: () => old.forEach((o) => o.setVisible(false)) });
    }
    MenuScene.shown = { season, mode: session.mode };
    applySeasonLook(season, session.mode);
    this.drawLandscape(0);

    const light = LIGHT[session.season];
    const horizon = HORIZON_Y + 40;
    addFade(this, 0x3f9fd8, VIEW.top, horizon, 0.26, 'top').setDepth(-2.9); // the sky is deeper at the top and glows over the hills
    addFade(this, light.tint, horizon - 330, horizon + 60, 0.75, 'bottom').setDepth(-2.8);
    this.clouds = new Clouds(this, -2, MenuScene.cloudState);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      MenuScene.cloudState = this.clouds.snapshot();
      MenuScene.driftState = this.drift.snapshot();
    });
    // haze in the valleys, and a shade over the ground in front
    addFade(this, light.tint, horizon - 90, horizon + 70, 0.5, 'middle').setDepth(HILL_DEPTHS[0] + 0.05);
    addFade(this, light.tint, horizon - 10, horizon + 130, 0.35, 'middle').setDepth(HILL_DEPTHS[1] + 0.05);
    addFade(this, 0x1d3a30, horizon + 160, VIEW.bottom, 0.34, 'bottom').setDepth(-1.2);
    addSunbeams(this, light.tint, light.beams).forEach((o) => o.setDepth(-1));
    const dust = this.add.container(0, 0, addMotes(this, light.tint)).setDepth(-0.8);
    this.parallax.add(dust, 34);
    this.drift = new SeasonDrift(this, -0.5, MenuScene.driftState); // behind the cards
    addVignette(this, 0.24).setDepth(-0.3);

    addCard(this, CARD.x, CARD.y, CARD.w, CARD.h);
    this.add.rectangle(GAME_WIDTH / 2, CARD.y + CARD.h / 2, 3, CARD.h - 60, UI.ink, 0.15);
  }

  /** Bakes the sky and the hills in the current look; every hill moves separately, so they reach over the screen's edges. */
  private drawLandscape(lift: number): Phaser.GameObjects.RenderTexture[] {
    const sky = bakeStatic(this, (g) => drawSky(g), -3 + lift);
    const hills = HILL_DEPTHS.map((depth, i) => {
      const hill = bakeStatic(this, (g) => drawHills(g, i), depth + lift);
      hill.setScale(hill.scale * OVERSCAN).setPosition(VIEW.left - ((OVERSCAN - 1) / 2) * (VIEW.right - VIEW.left), VIEW.top - ((OVERSCAN - 1) / 2) * (VIEW.bottom - VIEW.top));
      this.parallax.add(hill, 8 + i * 9);
      return hill;
    });
    return [sky, ...hills];
  }

  update(time: number, delta: number): void {
    this.parallax.update(time, delta);
    this.clouds.update(delta, 0);
    this.drift.update(delta);
  }

  private restart(): void {
    this.redraw = true;
    this.scene.restart();
  }

  private change(apply: () => void): void {
    apply();
    saveSession();
    this.restart();
  }

  /** Opens the obstacle selector; shows how many obstacles and helps are on. */
  private drawObstaclesButton(): void {
    const all = Object.entries(activeObstacles()).filter(([o]) => optionAvailable(o as ObstacleOption)).map(([, on]) => on);
    this.optionLabel(t('menu.obstacles'), ROW_Y[2], RIGHT.label);
    const width = 440;
    createButton(this, {
      x: RIGHT.right - width / 2,
      y: ROW_Y[2],
      width,
      height: CONTROL_H,
      label: t('menu.obstaclesCount', { n: all.filter(Boolean).length, total: all.length }),
      fontSize: 28,
      onClick: () => {
        this.scene.pause();
        this.scene.launch('Obstacles');
      },
    });
  }

  /** The name of the chosen season, and under it one button per season and a die for a random one. */
  private drawSeasons(): void {
    this.optionLabel(t('menu.season'), ROW_Y[0], RIGHT.label);
    this.add.text(RIGHT.right, ROW_Y[0], t(`season.${session.season}`), { fontFamily: FONT, fontSize: `${VALUE_FONT}px`, color: DARK, fontStyle: 'bold' }).setOrigin(1, 0.5);
    const width = 118;
    const pitch = (RIGHT.right - RIGHT.label - width) / (SEASON_CHOICES.length - 1);
    SEASON_CHOICES.forEach((season, i) => {
      createButton(this, {
        x: RIGHT.label + width / 2 + i * pitch,
        y: ROW_Y[1],
        width,
        height: CONTROL_H,
        label: '',
        icon: ICON[season],
        iconScale: 0.72,
        selected: session.season === season,
        onClick: () => this.change(() => {
          session.season = season;
        }),
      });
    });
  }

  private stepperRow(label: string, y: number, values: readonly number[], format: (v: number) => string, current: number, set: (v: number) => void): void {
    this.optionLabel(label, y);
    createStepper(this, {
      x: LEFT.control,
      y,
      width: LEFT.w,
      height: CONTROL_H,
      labels: values.map(format),
      labelSize: VALUE_FONT,
      index: Math.max(0, values.indexOf(current)),
      onChange: (i) => set(values[i]),
    });
  }

  private optionLabel(label: string, y: number, x = LEFT.label): void {
    this.add.text(x, y, label, { fontFamily: FONT, fontSize: `${LABEL_FONT}px`, color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
  }

  /** Draws the menu again with a key picked, or with a message about the last change. */
  private pickKey(pick: KeyPick): void {
    this.keyPick = pick;
    this.restart();
  }

  private waitForKey(picked: PickedKey): void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!this.sys.isActive() || e.repeat) return; // an overlay is open
      e.preventDefault();
      e.stopImmediatePropagation(); // Esc only cancels here, it doesn't open the settings
      this.pickKey(e.code === 'Escape' ? {} : { ...replaceKey(picked, e.code), player: picked.player });
    };
    window.addEventListener('keydown', onKeyDown, true); // before Phaser
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKeyDown, true));
  }

  private drawPlayerPanels({ picked, message, player }: KeyPick): void {
    const { y: top, h: panelH } = PANEL;
    const count = activePlayerCount();
    const { w: panelW, gap } = count > 3 ? PANEL.narrow : PANEL;
    const arrowX = panelW / 2 - 80;
    const toggleW = (panelW - 100) / 2;
    const total = count * panelW + (count - 1) * gap;
    const startX = (GAME_WIDTH - total) / 2 + panelW / 2;

    for (let i = 0; i < count; i++) {
      const cx = startX + i * (panelW + gap);
      const p = session.players[i];

      const first = this.children.length;
      addCard(this, cx - panelW / 2, top, panelW, panelH);

      this.add.text(cx, top + 36, t('menu.player', { n: i + 1 }), { fontFamily: FONT, fontSize: '38px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);

      // raccoon chooser: the raccoon on a soft spot in its color, with its name
      const color = RACCOON_COLORS[p.raccoon];
      this.add.image(cx, top + 150, glowTexture(this)).setDisplaySize(250, 220).setTint(color).setAlpha(0.7);
      this.add.ellipse(cx, top + 226, 170, 30, color, 0.6);
      const raccoon = this.add.image(cx, top + 234, TEX.raccoonBig(p.raccoon)).setOrigin(0.5, 1);
      this.tweens.add({ targets: raccoon, scaleY: raccoon.scaleY * 1.03, duration: 1100, delay: i * 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // breathing
      const name = this.add.text(cx, top + 262, raccoonName(p.raccoon), { fontFamily: FONT, fontSize: '30px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);
      // while a key is being changed, the instruction stands in place of the name
      const says = message && player === i ? message : picked?.player === i ? 'keys.press' : null;
      if (says) {
        name.setText(t(says));
        name.setScale(Math.min(1, (panelW - 40) / name.width));
        if (!picked) this.time.delayedCall(3500, () => name.setText(raccoonName(p.raccoon)).setScale(1));
      }
      const step = (d: number) => this.change(() => {
        p.raccoon = (p.raccoon + d + RACCOON_COUNT) % RACCOON_COUNT;
      });
      createButton(this, { x: cx - arrowX, y: top + 155, width: 90, height: 90, label: '', icon: ICON.chevronLeft, onClick: () => step(-1) });
      createButton(this, { x: cx + arrowX, y: top + 155, width: 90, height: 90, label: '', icon: ICON.chevronRight, onClick: () => step(1) });

      // Controls toggle
      (['keyboard', 'touch'] as const).forEach((scheme, k) => {
        createButton(this, {
          x: cx + (k - 0.5) * (toggleW + 20),
          y: top + 332,
          width: toggleW,
          height: 64,
          label: t(scheme === 'keyboard' ? 'menu.keyboard' : 'menu.touch'),
          fontSize: 28,
          selected: p.controls === scheme,
          onClick: () => this.change(() => {
            p.controls = scheme;
          }),
        });
      });
      // click a key, then press its replacement
      if (p.controls === 'keyboard') {
        const waiting = picked?.player === i ? picked.action : undefined;
        createKeyHint(this, cx, top + 417, i, 1.1, panelW - 60, {
          waiting,
          onPick: (action) => {
            audio.play('click');
            this.pickKey(waiting === action ? {} : { picked: { player: i, action } });
          },
        });
      }
      if (!this.redraw) riseIn(this, this.children.list.slice(first), 160 + i * 90);
    }
  }
}
