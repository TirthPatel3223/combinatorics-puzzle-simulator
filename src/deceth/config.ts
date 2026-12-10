/**
 * Constants for the MF8 DeCETH Cube. Change them here only. See docs/deceth-cube.md for sources.
 *
 * Model units: the cube is [-1, 1]^3, so 1 unit = half the edge length.
 */

/**
 * Depth of every cut: the flat plane e·x = CUT, where e is the midpoint of an edge, e.g. (1, 1, 0)
 * for UR. Fitted on four photos (Dice 0.94–0.96 at 0.5, clearly worse at 0.49 and 0.51). The
 * Helicopter Cube is CUT = 1; the Little Chop is CUT = 0.
 */
export const CUT = 0.5;

/** Edge length of the mass-produced MF8 puzzle (TwistyPuzzles museum). */
export const EDGE_MM = 63;

/** Model units per millimetre. */
export const MM = 2 / EDGE_MM;

/** Tolerance for "this piece lies on one side of a cut". Aligned cuts give values around 1e-15. */
export const EXACT_TOL = 1e-6;

/** Radius of the central ball: it fills the middle without touching any moving piece. */
export const CORE_R = 0.38;

/** Physical look in millimetres. Sticker margin and radius are fitted to the same four photos. */
export const LOOK = {
  bodyColor: '#141416',
  coreColor: '#0b0b0d',
  gapMm: 0.3, // gap between neighbouring pieces
  stickerMarginMm: 1.38, // from the cut line (and cube edge) to the sticker edge
  stickerRadiusMm: 0.9, // sticker corner rounding
  stickerLiftMm: 0.06,
  bevelOuterMm: 0.9, // rounding of edges on the cube's surface
  bevelInnerMm: 0.35, // rounding of edges between two cuts
};

/** Western colour scheme, as on the real puzzle (whose yellow is a lime yellow). */
export const COLORS = {
  U: '#f5f5f2', // white
  D: '#e2ef14', // lime yellow
  F: '#11a94f', // green
  B: '#1557d6', // blue
  R: '#d0142c', // red
  L: '#ff6a13', // orange
} as const;

export const TIMING = {
  /** Duration of a 180° turn; jumble turns are a little quicker. */
  moveMs: 320,
  /** A whole scramble aims to play in about this long, however many turns it has… */
  scrambleMs: 8000,
  /** …within these limits per turn, so each one is still visible. */
  scrambleMinMoveMs: 55,
  scrambleMaxMoveMs: 160,
};
