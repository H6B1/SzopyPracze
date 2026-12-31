import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config';
import { audio } from './audio/AudioEngine';
import { backgroundMusic } from './audio/Music';
import { session } from './core/session';
import { installRotateHint } from './ui/rotateHint';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { ResultsScene } from './scenes/ResultsScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ObstaclesScene } from './scenes/ObstaclesScene';
import { ChainTestScene } from './scenes/ChainTestScene';
import { DlcScene } from './scenes/DlcScene';
import { KeysScene } from './scenes/KeysScene';
import { TutorialScene } from './scenes/TutorialScene';
import { ModeScene } from './scenes/ModeScene';
import { SeasonWheelScene } from './scenes/SeasonWheelScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#24401e',
  scale: {
    mode: Phaser.Scale.EXPAND, // fills the whole window, see core/view.ts
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  fps: { target: session.fps }, // DEFAULT_FPS at first, changeable in the settings overlay
  input: { activePointers: 8 }, // multi-touch for up to 4 players (two thumbs each)
  audio: { noAudio: true }, // all sound goes through our own Web Audio engine (src/audio)
  scene: [BootScene, ModeScene, MenuScene, GameScene, ResultsScene, SeasonWheelScene, SettingsScene, KeysScene, ObstaclesScene, TutorialScene, DlcScene, ChainTestScene],
});

installRotateHint();
audio.init(session.musicOn, session.soundsOn, backgroundMusic);

// test API (window.szopy) only on the dev server; left out of the production build
if (import.meta.env.DEV) void import('./dev/devApi').then((m) => m.installDevApi(game));
