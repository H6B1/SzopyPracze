import Phaser from 'phaser';
import { addPiece, type Piece } from '../scene/pieces';

const OPEN_SCALE = 0.16; // the open leaf, seen almost edge on
const SWING = 0.2; // part of the way left, per frame

/** The leaf of a garden gate, swinging on its left hinges. */
export class GateView {
  private readonly leaf: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, piece: Piece) {
    this.leaf = addPiece(scene, piece);
  }

  update(open: boolean): void {
    this.leaf.scaleX = Phaser.Math.Linear(this.leaf.scaleX, open ? OPEN_SCALE : 1, SWING);
  }
}
