import type Phaser from 'phaser';
import { VIEW } from '../core/view';
import { session } from '../core/session';
import { t } from '../i18n';
import { createButton } from './Button';

/** Opens the DLC window over a menu; stands left of the settings gear and tells how many DLC are on. */
export function addDlcButton(scene: Phaser.Scene): void {
  const on = Object.values(session.dlc).filter(Boolean).length;
  createButton(scene, {
    x: VIEW.right - 220,
    y: VIEW.top + 70,
    width: 170,
    height: 84,
    label: on > 0 ? t('dlc.buttonCount', { n: on }) : t('dlc.button'),
    selected: on > 0,
    fontSize: 38,
    depth: 1500,
    onClick: () => {
      scene.scene.pause();
      scene.scene.launch('Dlc', { from: scene.scene.key });
    },
  });
}
