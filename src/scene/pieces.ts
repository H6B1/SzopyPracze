import type Phaser from 'phaser';
import { bake } from '../game/textures';

/** A part of the scenery drawn into its own small texture, so it can sort with the raccoons, or move. */
export interface Piece {
  key: string;
  depth: number;
  bounds: { x: number; y: number; w: number; h: number };
  draw: (g: Phaser.GameObjects.Graphics) => void;
}

export function addPiece(scene: Phaser.Scene, { key, depth, bounds: { x, y, w, h }, draw }: Piece): Phaser.GameObjects.Image {
  bake(scene, key, w, h, (g) => {
    g.translateCanvas(-x, -y);
    draw(g);
  });
  return scene.add.image(x, y, key).setOrigin(0).setDepth(depth);
}
