import Phaser from 'phaser';
import { createCloudTextures } from '../effects/Clouds';
import { createLeafTexture } from '../effects/Wind';
import { createGameTextures } from '../game/textures';
import { loadFonts } from '../ui/fonts';
import { loadIcons } from '../ui/icons';
import { createLogoTexture } from '../ui/logo';
import { createGearTexture } from '../ui/settingsButton';
import { applyModeTheme } from '../ui/theme';
import { session } from '../core/session';

/** Entry point: preload assets here later, then go to the start menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    applyModeTheme(session.mode);
    createLeafTexture(this);
    createCloudTextures(this);
    createGearTexture(this);
    createGameTextures(this);
    // SVG icons and the display font load asynchronously; the logo is drawn with that font
    const logo = loadFonts().then(() => createLogoTexture(this));
    void Promise.all([loadIcons(this), logo]).then(() => this.scene.start('Menu'));
  }
}
