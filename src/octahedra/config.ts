/**
 * Constants the flat-cut octahedra share. The proportions of each puzzle are in `puzzles/<puzzle>.ts`.
 * The octahedron is |x| + |y| + |z| <= 1 there; `pieces.ts` scales it so that its corners lie at VIEW_RADIUS.
 */

/** Distance from the centre to a corner in model units (a [-1, 1] cube has 1.73). */
export const VIEW_RADIUS = 1.73;

/** A turn is blocked when a piece crosses the cut by more than this (model units; aligned cuts give 1e-12). */
export const STRADDLE_TOL = 1e-5;

/** Physical look in millimetres. */
export const LOOK = {
  bodyColor: 0x141416,
  gapMm: 0.3,
  /** How far below the surface a cut through the centre is closed, so that no light comes through it. */
  fillingDepthMm: 1,
  bevelOuterMm: 0.5,
  bevelCutMm: 0.25,
  stickerLiftMm: 0.12,
} as const;

export const TIMING = {
  moveMs: 340,
  fastMoveMs: 190,
  scrambleMoveMs: 80,
} as const;
