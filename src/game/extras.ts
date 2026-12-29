/** The DLC that bring something into a yard now and then. */
export interface Extras {
  pigeons: boolean;
  /** Decides when and where; the same for every yard. */
  seed: number;
}

/** No DLC. */
export const NO_EXTRAS: Extras = { pigeons: false, seed: 0 };
