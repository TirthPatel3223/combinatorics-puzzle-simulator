/**
 * Dimensions, cut cones, sticker margins and palette of the VeryPuzzle Clover Octahedron Fragmentation.
 * Change constants here only; docs/verypuzzle-clover-octahedron-fragmentation.md says where each comes from.
 *
 * Model units: the distance from the puzzle's centre to a vertex is 1.
 */

/** Real edge length in millimetres, as two shops state. */
export const EDGE_MM = 120;
/** Millimetres to model units: the edge of the octahedron is sqrt(2). */
export const MM = Math.SQRT2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.5;

/**
 * Every edge carries two turning discs, one near each end. A disc's axis lies in the plane of the edge and
 * the centre, this far from the direction of the vertex. Left free in the fit it came out at 22.51°: the
 * eight axes round each equator are evenly spaced.
 */
export const AXIS_TILT = Math.PI / 8;
/**
 * One cut per axis: a cone about it with this half angle, its tip APEX out from the centre. Fitted to the
 * sticker borders on 12 faces in four photos (tools/cloveroct/border_fit.py: 0.5832, 0.1400); the photos two
 * at a time gave 0.5847, 0.1422 and 0.5817, 0.1382. Spheres fit clearly worse.
 */
export const CONE_ANGLE = 0.5832;
export const APEX = 0.14;

/** Radius of the ball inside: it takes in every part of the solid that the smallest pieces do not reach. */
export const CORE_RADIUS = 0.45;

export const PUZZLE_INFO = {
  name: 'VeryPuzzle Clover Octahedron Fragmentation',
  short: 'Clover Octahedron F.',
  maker: 'VeryPuzzle',
  year: 2018,
  edgeMm: EDGE_MM,
} as const;

/** Sticker colours by face index (FACES in geometry.ts), placed as on the shop photos. */
export const FACE_COLORS: readonly number[] = [
  0xd4302f, // URF red
  0x0f9a6c, // URB green
  0xf1e43c, // DRB yellow
  0x2f62d2, // DRF blue
  0xff7d1e, // DLF orange
  0xff80cf, // ULF pink
  0xb3b7c8, // ULB silver
  0x7e3f9c, // DLB purple
];

/** Distance from a cut within which a sample counts as on it. */
export const STRADDLE_TOL = 0.004;
/** Target spacing between a piece's surface sample points. */
export const SAMPLE_SPACING = 0.045;
/** Two stops closer than this (radians) are the same stop. */
export const ALIGN_TOL = 1e-4;
/** How far a sample may stick out of the octahedron before the puzzle counts as out of shape. */
export const BODY_TOL = 0.01;

export const LOOK = {
  plasticColor: 0x141517,
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the cut edges. */
  bevelMm: 0.5,
  /** Rounding of the ridges between two faces. */
  ridgeMm: 0.9,
  /** Black between a sticker and the piece's edge (cut or ridge) on every side; the photos give 0.97 at cuts and 1.22 at ridges. */
  stickerMarginMm: 1.05,
  stickerCornerMm: 0.35,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  /** A half turn; smaller angles are quicker. */
  turnMs: 420,
  scrambleMoveMs: 70,
  blockMs: 420,
} as const;
