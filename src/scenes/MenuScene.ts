import Phaser from 'phaser';
import {
  AVAILABLE_LANGUAGES,
  GAME_HEIGHT,
  GAME_WIDTH,
  KEY_HINTS,
  MATCH_DURATIONS_MIN,
  RACCOON_COUNT,
  RACCOON_PLACEHOLDER_COLORS,
  TEMPO_OPTIONS,
} from '../config';
import { getLanguage, setLanguage, t } from '../i18n';
import { saveSession, session } from '../core/session';
import { createButton } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';
import { Clouds, type CloudState } from '../effects/Clouds';
import { bakeStatic } from '../scene/bake';
import { drawHills, drawSky } from '../scene/drawBackdrop';
import { addSettingsButton } from '../ui/settingsButton';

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

    this.add
      .text(GAME_WIDTH / 2, 90, t('game.title'), { fontFamily: FONT, fontSize: '96px', color: UI.titleCss, fontStyle: 'bold', stroke: UI.inkCss, strokeThickness: 10 })
      .setOrigin(0.5);

    this.drawLanguageButtons();
    this.drawOptionRow(t('menu.players'), 205, [1, 2, 3], (n) => String(n), () => session.playerCount, (n) => {
      session.playerCount = n;
    });
    this.drawOptionRow(
      t('menu.duration'),
      295,
      [...MATCH_DURATIONS_MIN],
      (n) => t('menu.minutes', { n }),
      () => session.durationMin,
      (n) => {
        session.durationMin = n;
      },
    );
    this.drawOptionRow(
      t('menu.tempo'),
      385,
      [...TEMPO_OPTIONS],
      (n) => `×${n}`,
      () => session.tempo,
      (n) => {
        session.tempo = n;
      },
    );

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
      height: 110,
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
      g.fillStyle(UI.panel, 0.92).fillRoundedRect(200, 150, 1520, 290, 30);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(200, 150, 1520, 290, 30);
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

  private drawOptionRow<T extends number>(
    label: string,
    y: number,
    values: T[],
    format: (v: T) => string,
    getCurrent: () => T,
    set: (v: T) => void,
  ): void {
    this.add.text(260, y, label, { fontFamily: FONT, fontSize: '48px', color: DARK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    values.forEach((v, i) => {
      createButton(this, {
        x: 760 + i * 250,
        y,
        width: 220,
        height: 76,
        label: format(v),
        selected: getCurrent() === v,
        onClick: () => this.change(() => set(v)),
      });
    });
  }

  private drawPlayerPanels(): void {
    const panelW = 540;
    const gap = 40;
    const total = session.playerCount * panelW + (session.playerCount - 1) * gap;
    const startX = (GAME_WIDTH - total) / 2 + panelW / 2;
    const cy = 740;

    for (let i = 0; i < session.playerCount; i++) {
      const cx = startX + i * (panelW + gap);
      const p = session.players[i];

      const g = this.add.graphics();
      g.fillStyle(UI.panel, 0.92).fillRoundedRect(cx - panelW / 2, cy - 190, panelW, 380, 30);
      g.lineStyle(5, UI.ink, 1).strokeRoundedRect(cx - panelW / 2, cy - 190, panelW, 380, 30);

      this.add.text(cx, cy - 150, t('menu.player', { n: i + 1 }), { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);

      // Raccoon chooser (placeholder blob until stage 9)
      const color = RACCOON_PLACEHOLDER_COLORS[p.raccoon];
      const r = this.add.graphics();
      r.fillStyle(color, 1).fillCircle(cx, cy - 40, 62).fillCircle(cx - 42, cy - 90, 24).fillCircle(cx + 42, cy - 90, 24);
      r.fillStyle(UI.ink, 1).fillRect(cx - 52, cy - 60, 104, 26).fillCircle(cx - 22, cy - 47, 6).fillCircle(cx + 22, cy - 47, 6);
      this.add.text(cx, cy + 42, `${p.raccoon + 1} / ${RACCOON_COUNT}`, { fontFamily: FONT, fontSize: '30px', color: DARK }).setOrigin(0.5);
      const step = (d: number) => this.change(() => {
        p.raccoon = (p.raccoon + d + RACCOON_COUNT) % RACCOON_COUNT;
      });
      createButton(this, { x: cx - 190, y: cy - 40, width: 90, height: 90, label: '◀', onClick: () => step(-1) });
      createButton(this, { x: cx + 190, y: cy - 40, width: 90, height: 90, label: '▶', onClick: () => step(1) });

      // Controls toggle
      (['keyboard', 'touch'] as const).forEach((scheme, k) => {
        createButton(this, {
          x: cx - 125 + k * 250,
          y: cy + 100,
          width: 230,
          height: 76,
          label: t(scheme === 'keyboard' ? 'menu.keyboard' : 'menu.touch'),
          fontSize: 32,
          selected: p.controls === scheme,
          onClick: () => this.change(() => {
            p.controls = scheme;
          }),
        });
      });
      const hint = p.controls === 'keyboard' ? KEY_HINTS[i] : '';
      this.add.text(cx, cy + 160, hint, { fontFamily: FONT, fontSize: '26px', color: DARK }).setOrigin(0.5);
    }
  }
}
