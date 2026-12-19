import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config';
import { session } from './core/session';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { ResultsScene } from './scenes/ResultsScene';
import { SettingsScene } from './scenes/SettingsScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#24401e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  fps: { target: session.fps }, // 30 by default, changeable in the settings overlay
  input: { activePointers: 6 }, // multi-touch for up to 3 players
  scene: [BootScene, MenuScene, GameScene, ResultsScene, SettingsScene],
});
