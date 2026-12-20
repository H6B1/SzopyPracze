import Phaser from 'phaser';
import {
  AVAILABLE_LANGUAGES,
  GAME_HEIGHT,
  GAME_WIDTH,
  MATCH_DURATIONS_MIN,
  RACCOON_COUNT,
  RACCOON_COLORS,
  TEMPO_OPTIONS,
} from '../config';
import { getLanguage, raccoonName, setLanguage, t } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { TEX } from '../game/textures';
import { saveSession, session } from '../core/session';
import { createButton } from '../ui/Button';
import { ICON } from '../ui/icons';
import { createKeyHint } from '../ui/keyHint';
import { createStepSlider } from '../ui/StepSlider';
import { UI, UI_FONT } from '../ui/theme';
import { Clouds, type CloudState } from '../effects/Clouds';
import { bakeStatic } from '../scene/bake';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { addSettingsButton } from '../ui/settingsButton';
import { LOGO_TEXTURE } from '../ui/logo';

const FONT = UI_FONT;
const DARK = UI.inkCss;


export class MenuScene extends Phaser.Scene {
  private clouds!: Clouds;
  /** Cloud layout kept across scene restarts (the menu restarts on every option change). */
  private static cloudState?: CloudState[];

  constructor() {
    super('Menu');
  }

  create(): void {
    this.drawBackground();

    this.add.image(GAME_WIDTH / 2, 4, LOGO_TEXTURE).setOrigin(0.5, 0).setScale(0.8).setDepth(5); // above the option card: the tail may overlap it

    this.drawLanguageButtons();
    // the chosen mode; tapping it goes back to the mode choice
    createButton(this, {
      x: 300,
      y: 70,
      width: 270,
      height: 80,
      label: t(`mode.${session.mode}`),
      fontSize: 34,
      onClick: () => this.scene.start('Mode'),
    });
    // all options are sliders; the player count rebuilds the panels, so it applies on release
    this.sliderRow(t('menu.players'), 195, [1, 2, 3], (n) => t(`players.${n}` as TranslationKey), session.playerCount, (n) => {
      this.change(() => {
        session.playerCount = n;
      });
    }, true);
    this.sliderRow(t('menu.duration'), 272, [...MATCH_DURATIONS_MIN], (n) => t('menu.minutes', { n }), session.durationMin, (n) => {
      session.durationMin = n;
      saveSession();
    });
    const tempos = TEMPO_OPTIONS as readonly number[];
    this.sliderRow(t('menu.difficulty'), 349, tempos, (n) => t(`difficulty.${tempos.indexOf(n)}` as TranslationKey), session.tempo, (n) => {
      session.tempo = n;
      saveSession();
    });

    this.drawObstaclesButton();
    this.drawPlayerPanels();
    addSettingsButton(this);
    this.add
      .text(GAME_WIDTH - 20, GAME_HEIGHT - 16, `v${__APP_VERSION__}`, { fontFamily: FONT, fontSize: '24px', color: DARK })
      .setOrigin(1, 1)
      .setAlpha(0.7);

    createButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 80,
      width: 520,
      height: 100,
      label: t('menu.start'),
      fontSize: 64,
      fill: UI.accent,
      onClick: () => {
        saveSession();
        this.scene.start('Game');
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
      g.fillStyle(UI.panel, 0.92).fillRoundedRect(200, 140, 1520, 345, 30);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(200, 140, 1520, 345, 30);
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

  private drawLanguageButtons(): void {
    AVAILABLE_LANGUAGES.forEach((lang, i) => {
      createButton(this, {
        x: GAME_WIDTH - 220 + i * 120,
        y: 70,
        width: 100,
        height: 80,
        label: lang.toUpperCase(),
        fontSize: 36,
        selected: getLanguage() === lang,
        onClick: () => this.change(() => setLanguage(lang)),
      });
    });
  }

  /** Fourth option row: opens the obstacle selector; shows how many obstacles and helps are on. */
  private drawObstaclesButton(): void {
    const all = Object.values(session.obstacles);
    const y = 424;
    this.add.text(260, y, t('menu.obstacles'), { fontFamily: FONT, fontSize: '48px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    createButton(this, {
      x: 930,
      y,
      width: 480,
      height: 60,
      label: t('menu.obstaclesCount', { n: all.filter(Boolean).length, total: all.length }),
      fontSize: 34,
      onClick: () => {
        this.scene.pause();
        this.scene.launch('Obstacles');
      },
    });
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
    this.add.text(260, y, label, { fontFamily: FONT, fontSize: '48px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    createStepSlider(this, {
      x: 690,
      y,
      width: 480,
      labels: values.map(format),
      index: Math.max(0, values.indexOf(current)),
      onChange: (i) => set(values[i]),
      commitOnRelease,
    });
  }

  private drawPlayerPanels(): void {
    const panelW = 540;
    const gap = 40;
    const total = session.playerCount * panelW + (session.playerCount - 1) * gap;
    const startX = (GAME_WIDTH - total) / 2 + panelW / 2;
    const top = 505;
    const panelH = 430;

    for (let i = 0; i < session.playerCount; i++) {
      const cx = startX + i * (panelW + gap);
      const p = session.players[i];

      const g = this.add.graphics();
      g.fillStyle(UI.panel, 0.92).fillRoundedRect(cx - panelW / 2, top, panelW, panelH, 30);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - panelW / 2, top, panelW, panelH, 30);

      this.add.text(cx, top + 45, t('menu.player', { n: i + 1 }), { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);

      // raccoon chooser: the raccoon on a soft spot in its color, with its name
      g.fillStyle(RACCOON_COLORS[p.raccoon], 0.45).fillEllipse(cx, top + 202, 170, 30);
      this.add.image(cx, top + 210, TEX.raccoonBig(p.raccoon)).setOrigin(0.5, 1);
      this.add.text(cx, top + 240, raccoonName(p.raccoon), { fontFamily: FONT, fontSize: '32px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);
      const step = (d: number) => this.change(() => {
        p.raccoon = (p.raccoon + d + RACCOON_COUNT) % RACCOON_COUNT;
      });
      createButton(this, { x: cx - 190, y: top + 135, width: 90, height: 90, label: '', icon: ICON.chevronLeft, onClick: () => step(-1) });
      createButton(this, { x: cx + 190, y: top + 135, width: 90, height: 90, label: '', icon: ICON.chevronRight, onClick: () => step(1) });

      // Controls toggle
      (['keyboard', 'touch'] as const).forEach((scheme, k) => {
        createButton(this, {
          x: cx - 120 + k * 240,
          y: top + 312,
          width: 220,
          height: 76,
          label: t(scheme === 'keyboard' ? 'menu.keyboard' : 'menu.touch'),
          fontSize: 32,
          selected: p.controls === scheme,
          onClick: () => this.change(() => {
            p.controls = scheme;
          }),
        });
      });
      if (p.controls === 'keyboard') createKeyHint(this, cx, top + 395, i, 0.75);
    }
  }
}
