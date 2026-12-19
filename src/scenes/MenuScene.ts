import Phaser from 'phaser';
import {
  AVAILABLE_LANGUAGES,
  FPS_OPTIONS,
  GAME_HEIGHT,
  GAME_WIDTH,
  MATCH_DURATIONS_MIN,
  RACCOON_COUNT,
  RACCOON_PLACEHOLDER_COLORS,
  TEMPO_OPTIONS,
} from '../config';
import { getLanguage, setLanguage, t } from '../i18n';
import { saveSession, session } from '../core/session';
import { createButton } from '../ui/Button';

const FONT = 'sans-serif';
const DARK = '#4a3d73';

const KEY_HINTS = ['W A S D + Space', '← ↑ ↓ → + Enter', 'I J K L + H'];

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#bfe3f5');
    this.drawBackground();

    this.add
      .text(GAME_WIDTH / 2, 90, t('game.title'), { fontFamily: FONT, fontSize: '96px', color: '#5b4b8a', fontStyle: 'bold' })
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

    this.drawOptionRow(
      t('menu.fps'),
      475,
      [...FPS_OPTIONS],
      (n) => `${n} FPS`,
      () => session.fps,
      (n) => {
        session.fps = n;
        this.game.loop.targetFps = n; // applies immediately
      },
    );

    this.drawPlayerPanels();

    createButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 80,
      width: 520,
      height: 110,
      label: t('menu.start'),
      fontSize: 64,
      fill: 0xffd98a,
      onClick: () => {
        saveSession();
        this.scene.start('Game');
      },
    });
  }

  private drawBackground(): void {
    const g = this.add.graphics();
    g.fillStyle(0xcdeccb, 1).fillRect(0, GAME_HEIGHT - 200, GAME_WIDTH, 200);
    g.fillStyle(0xffffff, 0.8);
    [[300, 150], [1500, 120], [1100, 180]].forEach(([x, y]) => {
      g.fillCircle(x, y, 50).fillCircle(x + 50, y + 10, 40).fillCircle(x - 50, y + 10, 40);
    });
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
      g.fillStyle(0xffffff, 0.85).fillRoundedRect(cx - panelW / 2, cy - 190, panelW, 380, 30);
      g.lineStyle(5, 0x5b4b8a, 1).strokeRoundedRect(cx - panelW / 2, cy - 190, panelW, 380, 30);

      this.add.text(cx, cy - 150, t('menu.player', { n: i + 1 }), { fontFamily: FONT, fontSize: '44px', color: DARK, fontStyle: 'bold' }).setOrigin(0.5);

      // Raccoon chooser (placeholder blob until stage 9)
      const color = RACCOON_PLACEHOLDER_COLORS[p.raccoon];
      const r = this.add.graphics();
      r.fillStyle(color, 1).fillCircle(cx, cy - 40, 62).fillCircle(cx - 42, cy - 90, 24).fillCircle(cx + 42, cy - 90, 24);
      r.fillStyle(0x4a3d73, 1).fillRect(cx - 52, cy - 60, 104, 26).fillCircle(cx - 22, cy - 47, 6).fillCircle(cx + 22, cy - 47, 6);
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
