/**
 * Constants of the ten DaYan Gem Cubes. Change them here only.
 *
 * Every cut and face is given in the units of `docs/dayan-gem-cubes.md`: planes `x + y + z = 3` for the
 * hexagons of a truncated octahedron, `x = t` for its squares, with un-normalised normals (1,0,0),
 * (1,1,0) and (1,1,1). `pieces.ts` scales a puzzle so that its corners lie at VIEW_RADIUS.
 */

/** Distance from the centre to the furthest corner in model units (a [-1, 1] cube has 1.73). */
export const VIEW_RADIUS = 1.62;

const R2 = Math.SQRT2;
const R3 = Math.sqrt(3);

/**
 * The free proportions, fitted to photos with `tools/gem/refit.py` (camera and proportions together, no
 * hand-picked points). The fitted values are in the comments; where they came out next to a value the
 * geometry singles out, that one is used.
 */
export const FIT = {
  /** Gem II: squares at x = t. 1.702 and 1.708 on two photos. */
  gem2: { square: 1.705 },
  /**
   * Gem V: squares at x = t (1.787 to 1.800 on five photos), near cuts also at t, far cuts at -c (0.620 to
   * 0.631). The far cuts run along edges of the squares (no photo shows a sliver there), so c = 2t - 3.
   */
  gem5: { square: 1.805, near: 1.805, far: 0.61 },
  /** Gem VI: octagons at x = h: 1.326, 1.324. The rest follows from the wheels' eightfold symmetry. */
  gem6: { octagon: 1.324, wheel: 1, layer: R2 - 1, tilt: R2 - 1 },
  /** Gem VII: squares at x = t (1.505, 1.503), hexagon cuts x + y = e (1.495, 1.496), square cuts x = d (1.254, 1.254). */
  gem7: { square: 1.5, edgeCut: 1.5, faceCut: 1.25 },
  /** Gem 9: squares as far out as the hexagons, sqrt 3 (1.731, 1.726); cuts x + y = g (0.422, 0.422). */
  gem9: { square: R3, edgeCut: (3 - R3) / 3 },
} as const;

/** A turn is blocked when a piece crosses the cut by more than this (model units; aligned cuts give 1e-12). */
export const STRADDLE_TOL = 1e-5;

/** Physical look in millimetres. */
export const LOOK = {
  bodyColor: 0x141416,
  gapMm: 0.3,
  bevelOuterMm: 0.5,
  bevelCutMm: 0.25,
  stickerLiftMm: 0.12,
} as const;

export const TIMING = {
  moveMs: 340,
  fastMoveMs: 190,
  scrambleMoveMs: 80,
} as const;
