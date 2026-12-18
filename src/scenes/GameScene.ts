import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { session } from '../core/session';
import { t } from '../i18n';
import { createButton } from '../ui/Button';

/** Placeholder: shows the chosen settings. Real gameplay arrives in later stages. */
export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#cdeccb');
    const lines = [
      `${t('menu.players')}: ${session.playerCount}`,
      `${t('menu.duration')}: ${t('menu.minutes', { n: session.durationMin })}`,
      `${t('menu.tempo')}: ×${session.tempo}`,
      ...session.players
        .slice(0, session.playerCount)
        .map((p, i) => `${t('menu.player', { n: i + 1 })}: ${p.controls}, #${p.raccoon + 1}`),
    ];
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 60, lines.join('\n'), {
        fontFamily: 'sans-serif',
        fontSize: '48px',
        color: '#4a3d73',
        align: 'center',
        lineSpacing: 14,
      })
      .setOrigin(0.5);
    createButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 120,
      width: 420,
      height: 100,
      label: t('menu.back'),
      onClick: () => this.scene.start('Menu'),
    });
  }
}
