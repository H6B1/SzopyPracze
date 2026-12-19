import Phaser from 'phaser';
import { createCloudTextures } from '../effects/Clouds';
import { createLeafTexture } from '../effects/Wind';
import { createGameTextures } from '../game/textures';
import { createGearTexture } from '../ui/settingsButton';

/** Entry point: preload assets here later, then go to the start menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    createLeafTexture(this);
    createCloudTextures(this);
    createGearTexture(this);
    createGameTextures(this);
    this.scene.start('Menu');
  }
}
