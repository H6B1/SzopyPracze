import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { addIcon, ICON } from './icons';
import { UI } from './theme';

const R = 36;

/** Round button in a match that opens the chain reaction test (only shown with that DLC on). */
export function addChainButton(scene: Phaser.Scene, x: number, y: number, scale: number): { destroy(): void } {
  const disc = scene.add.graphics();
  disc.fillStyle(UI.button, 1).fillCircle(0, 0, R);
  disc.lineStyle(4, UI.ink, 1).strokeCircle(0, 0, R);
  const icon = addIcon(scene, 0, 0, ICON.chain, 0.75);
  const zone = scene.add.zone(0, 0, R * 2 + 10, R * 2 + 10).setInteractive({ useHandCursor: true });
  const box = scene.add.container(x, y, [disc, icon, zone]).setScale(scale).setDepth(1500);
  zone.on('pointerdown', () => {
    audio.play('click');
    scene.scene.pause();
    scene.scene.launch('ChainTest');
  });
  return { destroy: () => box.destroy() };
}
