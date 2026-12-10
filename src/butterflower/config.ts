/**
 * Physical dimensions, fitted spherical cuts, sticker margins, and palette of the LanLan Butterflower Cube.
 *
 * Also marketed as the LanLan Butterflower Copter ("Butterfly in Love with a Flower", 2020),
 * 57 mm edge length, 20 turning axes (12 Curvy-Copter-style edge axes + 8 shallow corner axes
 * with full octahedral O symmetry), 84 stickered moving pieces (+ 8 corner hubs + 8 internal wedges),
 * and 120 stickers (20 per face).
 */

/** Real physical edge length of the LanLan Butterflower Cube in millimetres (Cubezz / manufacturer spec). */
export const EDGE_MM = 57;
/** Millimetres to normalized puzzle units (the cube occupies [-1, 1]^3). */
export const MM = 2 / EDGE_MM;

/**
 * Spherical cut parameters fitted jointly across face-on and 3D product photos in `tools/butterflower/fit_cuts.py`:
 * - 12 Edge spheres (`E`): centered along edge axes `(±1, ±1, 0)/√2`
 * - 8 Corner spheres (`C`): centered along corner axes `(±1, ±1, ±1)/√3`, kissing at edge midpoints `(0, 1, 1)`
 */
export const EDGE_CENTER_DIST = 1.48500;
export const EDGE_RADIUS = 0.97800;
export const CORNER_CENTER_DIST = 1.77711;
export const CORNER_RADIUS = 1.02668;
/** Central spherical core radius (below min edge sphere depth EDGE_CENTER_DIST - EDGE_RADIUS = 0.50700). */
export const CORE_RADIUS = 0.48;

export const PUZZLE_INFO = {
  name: 'LanLan Butterflower Cube',
  year: 2020,
  edgeMm: EDGE_MM,
  axes: 20,
  stickeredPieces: 84,
  movingPieces: 100,
  stickers: 120,
  shapesPerFace: 20,
} as const;

/** Standard Western BOY color scheme matching LanLan Butterflower stock stickers. */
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
  gapMm: 0.32,
  /** Cut-edge bevel width vs outer cube-edge rounding. */
  bevelMm: 0.40,
  outerEdgeBevelMm: 0.85,
  /** Uniform inset from each filleted piece's flat top plateau (centres every sticker cleanly). */
  stickerInsetMm: 0.68,
  stickerCornerMm: 0.70,
  stickerLiftMm: 0.08,
} as const;

export const TIMING = {
  turnMs: 340,
  blockMs: 420,
} as const;
