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
 * The free proportions, fitted to photos with `tools/gem/fit.py` (camera and proportions together, no
 * hand-picked points). The fitted values are in the comments; where they came out next to a value the
 * geometry singles out, that one is used.
 */
export const FIT = {
  /** Gem II: squares at x = t. 1.698 and 1.702 on two photos. */
  gem2: { square: 1.7 },
  /** Gem V: squares at x = t, near cuts also at t, far cuts at -0.6. */
  gem5: { square: 1.8, near: 1.8, far: 0.6 },
  /** Gem VI: octagons at x = h: 1.3235, 1.3230. The rest follows from the wheels' eightfold symmetry. */
  gem6: { octagon: 1.323, wheel: 1, layer: R2 - 1, tilt: R2 - 1 },
  /** Gem VII: squares at x = t (1.498), hexagon cuts x + y = e (1.491), square cuts x = d (1.253). */
  gem7: { square: 1.5, edgeCut: 1.5, faceCut: 1.25 },
  /** Gem 9: squares as far out as the hexagons, sqrt 3 (1.728, 1.722); cuts x + y = g (0.420, 0.422). */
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
  stickerCornerMm: 0.9,
} as const;

export const TIMING = {
  moveMs: 340,
  fastMoveMs: 190,
  scrambleMoveMs: 80,
} as const;
