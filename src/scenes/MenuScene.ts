import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { setMenuMusic } from '../audio/Music';
import {
  GAME_HEIGHT,
  GAME_WIDTH,
  MATCH_DURATIONS_MIN,
  RACCOON_COUNT,
  RACCOON_COLORS,
  SEASON_CHOICES,
  TEMPO_OPTIONS,
  type ObstacleOption,
} from '../config';
import { raccoonName, t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { TEX } from '../game/textures';
import { activeObstacles, activePlayerCount, optionAvailable, saveSession, session } from '../core/session';
import { createButton } from '../ui/Button';
import { ICON } from '../ui/icons';
import { createKeyHint } from '../ui/keyHint';
import { replaceKey, type PickedKey } from '../ui/keyPick';
import { createStepSlider } from '../ui/StepSlider';
import { centerDesign, onViewChange, VIEW } from '../core/view';
import { UI, UI_FONT } from '../ui/theme';
import { Clouds, type CloudState } from '../effects/Clouds';
import { bakeStatic } from '../scene/bake';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { addSettingsButton } from '../ui/settingsButton';
import { logoTexture } from '../ui/logo';
import { createTape } from '../ui/tape';
import { applySeasonLook } from '../scene/season';

const FONT = UI_FONT;
const DARK = UI.inkCss;
const OPTION_FONT = 40; // option labels in the card
const ROW_Y = [240, 308, 376, 444, 512]; // option rows in the card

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

  private keyPick: KeyPick = {}; // for the next create() only

  constructor() {
    super('Menu');
  }

  create(): void {
    applySeasonLook(null, session.mode); // the menus have no season
    setMenuMusic();
    centerDesign(this);
    onViewChange(this, () => this.scene.restart());
    this.drawBackground();

    const logo = this.add.image(GAME_WIDTH / 2, 4, logoTexture(this)).setOrigin(0.5, 0).setScale(0.8).setDepth(5); // above the option card: the tail may overlap it

    // back to the mode choice, and the chosen mode on a tape in the corner
    createButton(this, { x: VIEW.left + 75, y: VIEW.top + 70, width: 110, height: 90, label: '', icon: ICON.arrowBack, onClick: () => this.scene.start('Mode') });
    // the mode on a tape stuck to the start of the logo, clear of the tail at its end
    const tape = createTape(this, 0, 0, t(`mode.${session.mode}`), 36, -15).setDepth(6);
    tape.setPosition(logo.x - logo.displayWidth / 2 - tape.getBounds().width / 2 + 40, 134);
    // all options are sliders; the player count rebuilds the panels, so it applies on release
    if (session.mode === 'coop') {
      // co-op is always for two: the row just says so
      this.optionLabel(t('menu.players'), ROW_Y[0]);
      this.add.text(930, ROW_Y[0], t('players.2'), { fontFamily: FONT, fontSize: '34px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);
    } else {
      this.sliderRow(t('menu.players'), ROW_Y[0], [1, 2, 3], (n) => t(`players.${n}` as TranslationKey), session.playerCount, (n) => {
        this.change(() => {
          session.playerCount = n;
        });
      }, true);
    }
    this.sliderRow(t('menu.duration'), ROW_Y[1], [...MATCH_DURATIONS_MIN], (n) => t('menu.minutes', { n }), session.durationMin, (n) => {
      session.durationMin = n;
      saveSession();
    });
    const tempos = TEMPO_OPTIONS as readonly number[];
    this.sliderRow(t('menu.difficulty'), ROW_Y[2], tempos, (n) => t(`difficulty.${tempos.indexOf(n)}` as TranslationKey), session.tempo, (n) => {
      session.tempo = n;
      saveSession();
    });

    this.seasonRow(ROW_Y[3]);

    this.drawObstaclesButton();
    const pick = this.keyPick;
    this.keyPick = {};
    this.drawPlayerPanels(pick);
    if (pick.picked) this.waitForKey(pick.picked);
    addSettingsButton(this);
    this.add
      .text(VIEW.right - 20, VIEW.bottom - 16, `v${__APP_VERSION__}`, { fontFamily: FONT, fontSize: '24px', color: DARK })
      .setOrigin(1, 1)
      .setAlpha(0.7);

    createButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 66,
      width: 520,
      height: 90,
      label: t('menu.start'),
      fontSize: 64,
      fill: UI.accent,
      onClick: () => {
        saveSession();
        this.scene.start('Game', { ask: true });
      },
    });
  }

  /** Same backdrop as the game: baked sky and hills with drifting clouds between them. */
  private drawBackground(): void {
    bakeStatic(this, (g) => drawSky(g), -3);
    this.clouds = new Clouds(this, -2, MenuScene.cloudState);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      MenuScene.cloudState = this.clouds.snapshot();
    });
    bakeStatic(this, (g) => drawHills(g), -1);
    // cream card behind the option rows so labels stay readable over the hatched hills
    bakeStatic(this, (g) => {
      g.fillStyle(UI.panel, 0.92).fillRoundedRect(200, 202, 1520, 344, 30);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(200, 202, 1520, 344, 30);
    }, 0);
  }

  update(_time: number, delta: number): void {
    this.clouds.update(delta, 0);
  }

  private change(apply: () => void): void {
    apply();
    saveSession();
    this.scene.restart();
  }

  /** Last option row: opens the obstacle selector; shows how many obstacles and helps are on. */
  private drawObstaclesButton(): void {
    const all = Object.entries(activeObstacles()).filter(([o]) => optionAvailable(o as ObstacleOption)).map(([, on]) => on);
    const y = ROW_Y[4];
    this.add.text(260, y, t('menu.obstacles'), { fontFamily: FONT, fontSize: `${OPTION_FONT}px`, color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    createButton(this, {
      x: 930,
      y,
      width: 480,
      height: 54,
      label: t('menu.obstaclesCount', { n: all.filter(Boolean).length, total: all.length }),
      fontSize: 30,
      onClick: () => {
        this.scene.pause();
        this.scene.launch('Obstacles');
      },
    });
  }

  /** One button per season and a die for a random one; the name of the chosen one stands beside them. */
  private seasonRow(y: number): void {
    this.optionLabel(t('menu.season'), y);
    SEASON_CHOICES.forEach((season, i) => {
      createButton(this, {
        x: 734 + i * 98,
        y,
        width: 88,
        height: 60,
        label: '',
        icon: ICON[season],
        iconScale: 0.72,
        selected: session.season === season,
        onClick: () => this.change(() => {
          session.season = season;
        }),
      });
    });
    this.add.text(1234, y, t(`season.${session.season}`), { fontFamily: FONT, fontSize: '34px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
  }

  private sliderRow(
    label: string,
    y: number,
    values: readonly number[],
    format: (v: number) => string,
    current: number,
    set: (v: number) => void,
    commitOnRelease = false,
  ): void {
    this.optionLabel(label, y);
    createStepSlider(this, {
      x: 690,
      y,
      width: 480,
      labels: values.map(format),
      labelSize: 34,
      index: Math.max(0, values.indexOf(current)),
      onChange: (i) => set(values[i]),
      commitOnRelease,
    });
  }

  private optionLabel(label: string, y: number): void {
    this.add.text(260, y, label, { fontFamily: FONT, fontSize: `${OPTION_FONT}px`, color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
  }

  /** Draws the menu again with a key picked, or with a message about the last change. */
  private pickKey(pick: KeyPick): void {
    this.keyPick = pick;
    this.scene.restart();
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
    const panelW = 540;
    const gap = 40;
    const count = activePlayerCount();
    const total = count * panelW + (count - 1) * gap;
    const startX = (GAME_WIDTH - total) / 2 + panelW / 2;
    const top = 558;
    const panelH = 400;

    for (let i = 0; i < count; i++) {
      const cx = startX + i * (panelW + gap);
      const p = session.players[i];

      const g = this.add.graphics();
      g.fillStyle(UI.panel, 0.92).fillRoundedRect(cx - panelW / 2, top, panelW, panelH, 30);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - panelW / 2, top, panelW, panelH, 30);

      this.add.text(cx, top + 45, t('menu.player', { n: i + 1 }), { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);

      // raccoon chooser: the raccoon on a soft spot in its color, with its name
      g.fillStyle(RACCOON_COLORS[p.raccoon], 0.45).fillEllipse(cx, top + 202, 170, 30);
      this.add.image(cx, top + 210, TEX.raccoonBig(p.raccoon)).setOrigin(0.5, 1);
      const name = this.add.text(cx, top + 235, raccoonName(p.raccoon), { fontFamily: FONT, fontSize: '32px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);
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
      createButton(this, { x: cx - 190, y: top + 135, width: 90, height: 90, label: '', icon: ICON.chevronLeft, onClick: () => step(-1) });
      createButton(this, { x: cx + 190, y: top + 135, width: 90, height: 90, label: '', icon: ICON.chevronRight, onClick: () => step(1) });

      // Controls toggle
      (['keyboard', 'touch'] as const).forEach((scheme, k) => {
        createButton(this, {
          x: cx - 120 + k * 240,
          y: top + 292,
          width: 220,
          height: 66,
          label: t(scheme === 'keyboard' ? 'menu.keyboard' : 'menu.touch'),
          fontSize: 32,
          selected: p.controls === scheme,
          onClick: () => this.change(() => {
            p.controls = scheme;
          }),
        });
      });
      // click a key, then press its replacement
      if (p.controls === 'keyboard') {
        const waiting = picked?.player === i ? picked.action : undefined;
        createKeyHint(this, cx, top + 364, i, 1.1, 480, {
          waiting,
          onPick: (action) => {
            audio.play('click');
            this.pickKey(waiting === action ? {} : { picked: { player: i, action } });
          },
        });
      }
    }
  }
}
