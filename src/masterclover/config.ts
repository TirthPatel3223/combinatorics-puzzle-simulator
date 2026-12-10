/**
 * Physical dimensions, cut spheres, sticker margins and palette of the LanLan Master Clover Cube
 * (Runchuan Lan / LanLan, 2021, 57 mm; Twisty Puzzles museum item 8969).
 *
 * It is the two-layer version of the 4-Leaf-Clover Cube: 12 edge axes, each with a shallow and a
 * deep spherical cut.
 */

/** Real edge length in millimetres. */
export const EDGE_MM = 57;
/** Millimetres to puzzle units (the cube is [-1, 1]^3). */
export const MM = 2 / EDGE_MM;

/**
 * Every cut sphere is centred on an edge midpoint, at distance sqrt(2) from the cube centre.
 * `tools/masterclover/fit_cuts.py` fitted this to two independent photos of the real puzzle.
 */
export const CENTER_DIST = Math.SQRT2;
/**
 * Shallow (outer) layer radius. Just under sqrt(2)/2, where the shallow spheres of neighbouring
 * edges would touch: that leaves the hidden neck joining a centre's corner square to its diamond.
 */
export const SMALL_RADIUS = 0.7;
/**
 * Deep layer radius. Just under 1, the radius at which the sphere would pass through the cube
 * corners and the spheres of opposite edges would meet in the middle of a face.
 */
export const BIG_RADIUS = 0.99;
/** Black core ball, inside the closest approach of the deep spheres (sqrt(2) - 0.99 = 0.42). */
export const CORE_RADIUS = 0.4;

export const PUZZLE_INFO = {
  name: 'LanLan Master Clover Cube',
  designer: 'Runchuan Lan',
  year: 2021,
  edgeMm: EDGE_MM,
  axes: 12,
  layers: 2,
  movingPieces: 96,
  stickers: 120,
  shapesPerFace: 20,
} as const;

/** Western (BOY) scheme, as on the retail puzzle. */
export const FACE_COLORS: Readonly<Record<'F' | 'B' | 'U' | 'D' | 'R' | 'L', number>> = {
  U: 0xf4f4f0, // white
  D: 0xffd500, // yellow
  F: 0x009e47, // green
  B: 0x0046ad, // blue
  R: 0xc41e3a, // red
  L: 0xff5800, // orange
};

/** Distance from a cut sphere within which a sample counts as on it. */
export const STRADDLE_TOL = 0.012;
/** Target spacing between a piece's surface sample points. */
export const SAMPLE_SPACING = 0.075;
/** Two stops closer than this (radians) are the same stop. */
export const ALIGN_TOL = 1e-4;

export const LOOK = {
  plasticColor: 0x16181c,
  gapMm: 0.3,
  /** Rounding of the cut edges. */
  bevelMm: 0.35,
  /** Rounding of the outer cube edges. */
  outerEdgeBevelMm: 0.8,
  /** Inset of every sticker from its piece's flat top, the same on all sides. */
  stickerInsetMm: 0.75,
  stickerCornerMm: 0.6,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 340,
  blockMs: 420,
} as const;
