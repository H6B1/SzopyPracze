import Phaser from 'phaser';
import { createCloudTextures } from '../effects/Clouds';
import { createLeafTexture } from '../effects/Wind';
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
    this.scene.start('Menu');
  }
}
