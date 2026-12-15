/**
 * Physical dimensions, fitted spherical cuts, sticker margins, and palette of the LanLan Sunflower Cube.
 *
 * Designed by Runchuan Lan (LanLan, 2020, 57 mm edge length, Western BOY color scheme).
 * Geometrically a cornerless 24-axis triakis-octahedron / truncated-cube edge-turning jumble puzzle:
 *   - 24 turning axes at permutations of (±(√2 − 1), ±1, ±1), 2 per cube edge
 *   - 24 equal spherical cut surfaces (one per axis)
 *   - 69 total pieces: 1 fixed center-core (6 stickers) + 68 moving pieces:
 *       24 wings (Flügel, 2 stickers each = 48),
 *       12 edges (Kantensteine, 2 stickers each = 24),
 *       24 leaves (Blättchen, 1 sticker each = 24),
 *        8 hidden internal corner wedges (0 stickers)
 *   - 102 stickers total (17 per face).
 */

/** Real physical edge length of the LanLan Sunflower Cube in millimetres (Cubezz / Museum spec). */
export const EDGE_MM = 57;
/** Millimetres to normalized puzzle units (the cube occupies [-1, 1]^3). */
export const MM = 2 / EDGE_MM;

/**
 * Exact truncated-cube / triakis-octahedron axis parameter a = √2 − 1 ≈ 0.41421356.
 * This is the unique value making every axis's 3 neighbours (its edge-mate and 2 corner-adjacent
 * axes) equidistant at 32.650° (dot = 0.841983), yielding exact alignment stops at ±62.80° and ±148.60°.
 */
export const TRIAKIS_A = Math.SQRT2 - 1;

/**
 * Spherical cut parameters fitted jointly across face-on and 3/4 product photos:
 * s = 0.910 -> SPHERE_CENTER_DIST = s * √(a² + 2) = 1.34100, SPHERE_RADIUS = 0.58700.
 */
export const SPHERE_CENTER_DIST = 1.34100;
export const SPHERE_RADIUS = 0.58700;
/** Central spherical core radius (below min sphere depth D − R = 0.75400). */
export const CORE_RADIUS = 0.52;

export const PUZZLE_INFO = {
  name: 'LanLan Sunflower Cube',
  year: 2020,
  edgeMm: EDGE_MM,
  axes: 24,
  stickeredPieces: 61,
  movingPieces: 68,
  totalPieces: 69,
  stickers: 102,
  shapesPerFace: 17,
} as const;

/** Standard Western BOY color scheme matching LanLan Sunflower Cube stock stickers. */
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
/** Target spacing between sample points on a piece's surface (~2.4 mm; circle boundaries use half). */
export const SAMPLE_SPACING = 0.085;
/** Maximum angle difference (radians) between two stops treated as the same. */
export const ALIGN_TOL = 1e-4;

export const LOOK = {
  plasticColor: 0x16181c,
  gapMm: 0.34,
  /** Cut-edge bevel width vs outer cube-edge rounding. */
  bevelMm: 0.42,
  outerEdgeBevelMm: 1.05,
  /** Uniform inset from each filleted piece's flat top plateau. */
  stickerInsetMm: 0.72,
  stickerCornerMm: 0.62,
  stickerLiftMm: 0.08,
} as const;

export const TIMING = {
  turnMs: 340,
  blockMs: 420,
} as const;
