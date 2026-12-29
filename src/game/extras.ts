/** The DLC that bring something into a yard now and then. */
export interface Extras {
  pigeons: boolean;
  foam: boolean;
  /** Decides when and where; the same for every yard. */
  seed: number;
}

/** No DLC. */
export const NO_EXTRAS: Extras = { pigeons: false, foam: false, seed: 0 };
