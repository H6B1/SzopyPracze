import Phaser from 'phaser';
import { createCloudTextures } from '../effects/Clouds';
import { createDisasterTextures } from '../effects/disasterTextures';
import { createFoamTextures } from '../effects/FoamFx';
import { createPigeonTextures } from '../effects/PigeonFx';
import { createLeafTexture } from '../effects/Wind';
import { createCoopTextures } from '../game/coopTextures';
import { createGameTextures } from '../game/textures';
import { loadFonts } from '../ui/fonts';
import { loadIcons } from '../ui/icons';
import { logoTexture } from '../ui/logo';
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
    createCoopTextures(this);
    createDisasterTextures(this);
    createPigeonTextures(this);
    createFoamTextures(this);
    // SVG icons and the display font load asynchronously; the logo is drawn with that font
    const logo = loadFonts().then(() => logoTexture(this));
    void Promise.all([loadIcons(this), logo]).then(() => this.scene.start('Mode'));
  }
}
