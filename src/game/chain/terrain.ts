import type { CellPos } from '../YardModel';

/** How a chain reaction changes walking in a model (see ChainYard). */
export interface Terrain {
  /** Something big stands there. */
  blocked(cell: CellPos): boolean;
  /** A step onto the cell slides one further. */
  slippery(cell: CellPos): boolean;
}
