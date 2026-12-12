/**
 * Physical dimensions, calibrated spherical cuts, sticker margins, and palette of the LanLan Flower Copter.
 *
 * Designed by Minh Sanghsu (arvinshu / Dolimo, 2011) and mass-produced by LanLan (2017),
 * 57 mm edge length, 20 turning axes (12 deep Curvy-Copter-style spherical edge axes + 8 deep
 * Dino/Compy-style spherical corner axes with full octahedral O symmetry), 92 stickered moving pieces
 * (8 corners, 12 edges, 24 tornados, 24 left-chiral petals, 24 right-chiral petals), and 120 stickers
 * (20 per face).
 */

/** Real physical edge length of the LanLan Flower Copter in millimetres (retail spec). */
export const EDGE_MM = 57;
/** Millimetres to normalized puzzle units (the cube occupies [-1, 1]^3). */
export const MM = 2 / EDGE_MM;

/**
 * Spherical cut parameters fitted jointly across 5 independent rectified product/review photos
 * (`dev-assets/flower-copter/fit_forward.py`, mean sticker Dice = 0.882 across 5 photos):
 * - 12 Edge spheres (`E`): centered along edge axes `(±1, ±1, 0)/√2`, reaching across equator
 *   edges to carve out the 8 corner pieces and 8 petals per face.
 * - 8 Corner spheres (`C`): centered along corner axes `(±1, ±1, ±1)/√3`, passing near the
 *   face centers to separate the 24 tornados from the 48 chiral petals and 12 edges.
 */
export const EDGE_CENTER_DIST = 2.09814;
export const EDGE_RADIUS = 1.55345;
export const CORNER_CENTER_DIST = 1.81588;
export const CORNER_RADIUS = 1.47882;
/** Central spherical core radius (comfortably inside minimum piece radius ~0.571). */
export const CORE_RADIUS = 0.48;

export const PUZZLE_INFO = {
  name: 'LanLan Flower Copter',
  year: 2017,
  edgeMm: EDGE_MM,
  axes: 20,
  stickeredPieces: 92,
  movingPieces: 92,
  stickers: 120,
  shapesPerFace: 20,
} as const;

/** Standard Western BOY color scheme matching LanLan Flower Copter stock stickers. */
export const FACE_COLORS: Readonly<Record<'F' | 'B' | 'U' | 'D' | 'R' | 'L', number>> = {
  U: 0xf4f4f0, // White
  D: 0xffd500, // Yellow
  F: 0x009e47, // Green
  B: 0x0046ad, // Blue
  R: 0xc41e3a, // Red
  L: 0xff5800, // Orange
};

/** Distance from a cut sphere's surface within which a sample counts as on the boundary (~0.43 mm). */
export const STRADDLE_TOL = 0.015;
/** Target spacing between sample points on a piece's surface (~2.3 mm; circle boundaries use half). */
export const SAMPLE_SPACING = 0.08;
/** Maximum angle difference (radians) between two stops treated as the same. */
export const ALIGN_TOL = 1e-4;

export const LOOK = {
  plasticColor: 0x16181c,
  gapMm: 0.32,
  /** Cut-edge bevel width vs outer cube-edge rounding (calibrated to photo forward fit). */
  bevelMm: 0.35,
  outerEdgeBevelMm: 0.85,
  /** Uniform inset from each filleted piece's flat top plateau (centres every sticker cleanly). */
  stickerInsetMm: 0.54,
  stickerCornerMm: 0.57,
  stickerLiftMm: 0.08,
} as const;

export const TIMING = {
  turnMs: 340,
  blockMs: 420,
} as const;
