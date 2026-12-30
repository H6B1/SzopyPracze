import type Phaser from 'phaser';
import type { Season } from '../config';
import { addIcon, ICON } from './icons';
import { UI } from './theme';

const R = 34;
const DEPTH = 1500;

/** Small round sign with the season of the match, part of the HUD. */
export function createSeasonBadge(scene: Phaser.Scene, x: number, y: number, scale: number, season: Season): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(UI.ink, UI.shadowAlpha).fillCircle(0, 5, R);
  g.fillStyle(UI.panel, 0.95).fillCircle(0, 0, R);
  g.lineStyle(5, UI.ink, 1).strokeCircle(0, 0, R);
  return scene.add.container(x, y, [g, addIcon(scene, 0, 0, ICON[season], 0.75)]).setScale(scale).setDepth(DEPTH);
}
