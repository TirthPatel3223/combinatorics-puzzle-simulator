/**
 * Constants of the flat-cut tetrahedral puzzles. Change them here only.
 *
 * Frame of src/pyraminx: y up, the inscribed sphere has radius 1, so a face is n·x = 1 and a corner is 3
 * from the centre. U is the top corner, L front left, R front right, B at the back.
 */

/** Distance from the centre to the furthest corner in scene units (a [-1, 1] cube has 1.73). */
export const VIEW_RADIUS = 1.86;

/** The free proportions, fitted to photos with `tools/tetra/fit.py` (camera and proportions together). */
export const FIT = {
  /**
   * Lee Pyraminx II: a Skewb whose half above the U plane is turned. Free in the fit: that angle (90.8, 91.0,
   * 90.8 degrees on three photos), the angle of the lower half (-0.1, 0.2, -0.2) and the height of the
   * centre (0.003, 0.009, -0.016). So 90 degrees, 0, and the middle of the tetrahedron.
   */
  lee: { topDeg: 90, lowDeg: 0, height: 0 },
  /** Trefoil: the grooves meet in the middle of a face, which puts the corner caps at exactly 1/3. */
  trefoil: { cap: 1 / 3 },
  /** Vulcano: how far out the recessed faces lie, where the outer plates lie at 1 (0.496, 0.475, 0.476 on three photos). */
  volcano: { recess: 0.48 },
} as const;

/** Free proportions of the round-cut puzzles, from the photo fits. */
export const CURVED = {
  /** DuoMo: height of the cup's floor and radius of its wall (tools/tetra/duomo.py; a straight wall fits best). */
  duomo: { floor: -0.111, wall: 1.31 },
  /**
   * Carnation (tools/tetra/curved.py, two photos): the faces are parts of balls of radius `ball` (3.54, 3.51);
   * a cone round every corner through the middles of the edges (54.8 and 54.4 degrees for 54.7); a cone round
   * every face of half-angle 39.9 and 40.0 degrees with its tip below the centre (-0.40, -0.38).
   */
  /**
   * Platypus V3 (tools/tetra/curved.py, two photos), in radii of a column: its end (1.56, 1.50), the cut round it
   * (1.01, 0.95), how softly the columns flow together (0.085, 0.091), how far the face cut bends away from a
   * straight line half way along a column (0.006, 0.012), and the button on every side.
   */
  platypus: { height: 1.53, ring: 0.98, blend: 0.09, lift: 0.01, button: 0.21 },
  /**
   * Gear Pyraminx, after Timur Evbatyrov's own tutorial: gears of 9 (corner), 6 (edge) and 15 teeth (the rest), cut
   * by cones from the centre that touch each other. The stickers' outlines are fitted to a front photo of the
   * Meffert's one (tools/tetra/gear.py): half-angle, height, squareness and slimness of the teeth, border at the rim.
   */
  gear: {
    body: { square: 2, slim: 0.2, gap: 0.012 },
    corner: { mean: 0.47, height: 0.115, square: 3.7, slim: 0.6, rim: 0.127 },
    edge: { mean: 0.29, height: 0.1045, square: 2.8, slim: 0.26, rim: 0.091 },
  },
  carnation: { ball: 3.52, discDeg: 39.9, tip: -0.39 },
} as const;

/** A turn is blocked when a piece crosses the cut by more than this (aligned cuts give 1e-12). */
export const STRADDLE_TOL = 1e-5;

/** Physical look in millimetres, where a puzzle does not say otherwise. */
export const LOOK = {
  /** Next to nothing: the cuts that run through the middle would let light through. The bevels make the grooves. */
  gapMm: 0.02,
  /** Round-cut puzzles of bare plastic: a real gap, which gives the dark seams. */
  gapBareMm: 0.2,
  bevelOuterMm: 0.75,
  bevelCutMm: 0.4,
  stickerLiftMm: 0.1,
  /** Stickerless pieces: bevel round a tile, and how far its corners and the upright edges below them are rounded. */
  bevelBareMm: 0.6,
  tileCornerMm: 1.6,
  postMm: 1.6,
} as const;

export const TIMING = {
  moveMs: 340,
  fastMoveMs: 190,
  scrambleMoveMs: 80,
} as const;
