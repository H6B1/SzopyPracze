import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { t } from '../i18n';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#bfe3f5');
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, t('game.title'), {
        fontFamily: 'sans-serif',
        fontSize: '96px',
        color: '#5b4b8a',
      })
      .setOrigin(0.5);
  }
}
