import Phaser from 'phaser';

/** Entry point: preload assets here later, then go to the start menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Menu');
  }
}
