/**
 * Dimensions, cut spheres, sticker margins and palette of the AJ Bauhinia Dodecahedron II (AJ, 2020),
 * a dodecahedron-shaped Radiolarian 3 (Jason Smith, 2010). Change constants here only;
 * docs/aj-bauhinia-dodecahedron-ii.md says where each number comes from.
 *
 * Model units: the distance from the puzzle's centre to a face is 1.
 */

const PHI = (1 + Math.sqrt(5)) / 2;

/** Real edge length in millimetres, as the shop states. */
export const EDGE_MM = 40;
/** Millimetres to model units: the inradius of a dodecahedron is phi^2 / (2 sqrt(3 - phi)) edges. */
export const MM = (2 * Math.sqrt(3 - PHI)) / (PHI * PHI * EDGE_MM);
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Every corner has one cut, a sphere centred on the corner's axis. Fitted to two near-face-on photos on
 * their own (1.415, 1.074 and 1.428, 1.082) and together (1.421, 1.078) by tools/bauhinia2/fit.py.
 * Cones and planes do not fit.
 */
export const CENTER_DIST = 1.42;
export const CUT_RADIUS = 1.077;

/** Radius of the ball inside: it takes in every part of the solid that no visible piece reaches. */
export const CORE_RADIUS = 0.545;

export const PUZZLE_INFO = {
  name: 'AJ Bauhinia Dodecahedron II',
  short: 'Bauhinia II',
  designer: 'AJ',
  mechanism: 'Radiolarian 3 (Jason Smith)',
  year: 2020,
  edgeMm: EDGE_MM,
} as const;

/**
 * The 12 colours of the maker's sticker set, by face index (FACES in src/megaminx/geometry.ts), placed as
 * on the shop's photos of the white and the grey face.
 */
export const FACE_COLORS: readonly number[] = [
  0xf4f4f1, // U   white
  0x0c9a4a, // F   green
  0xdf1f1c, // R   red
  0x2546c4, // BR  blue
  0xf6b400, // BL  golden yellow
  0x7a4bb0, // L   purple
  0x9aa09e, // D   grey
  0xfff04a, // DR  lemon yellow
  0xe23a8e, // DBR magenta
  0x14b5a5, // B   teal
  0xff7a14, // DBL orange
  0x4bb4f0, // DL  light blue
];

/** Distance from a cut sphere within which a sample counts as on it. */
export const STRADDLE_TOL = 0.008;
/** Target spacing between a piece's surface sample points. */
export const SAMPLE_SPACING = 0.05;
/** Two stops closer than this (radians) are the same stop. */
export const ALIGN_TOL = 1e-4;
/** How far a sample may stick out of the dodecahedron before the puzzle counts as out of shape. */
export const BODY_TOL = 0.01;

export const LOOK = {
  plasticColor: 0x141517,
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the cut edges. */
  bevelMm: 0.5,
  /** Rounding of the ridges between two faces. */
  ridgeMm: 1.5,
  /** Black between a sticker and the piece's edge (cut or ridge) on every side; the photos give 1.3 to 1.4 mm. */
  stickerMarginMm: 1.35,
  stickerCornerMm: 0.55,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  /** A 120° turn; smaller angles are quicker. */
  turnMs: 360,
  scrambleMoveMs: 70,
  blockMs: 420,
} as const;
