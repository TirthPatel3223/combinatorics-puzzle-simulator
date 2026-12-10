/**
 * Physical dimensions, fitted spherical cuts, sticker margins, and palette of the DaYan ShuangFeiYan Cube.
 *
 * Designed by Daqing Bao (DaYan, 2018), 67 mm edge length, 16 turning axes (4 hexagonal corner axes
 * + 12 pentagonal axes with Td symmetry), 86 moving pieces, 126 stickers (21 per face).
 */

/** Real physical edge length of the DaYan ShuangFeiYan Cube in millimetres. */
export const EDGE_MM = 67;
/** Millimetres to normalized puzzle units (the cube occupies [-1, 1]^3). */
export const MM = 2 / EDGE_MM;

/** Spherical cut parameters fitted jointly across reference product photos in tools/shuangfeiyan/fit_cuts.py. */
export const PENT_CENTER_DIST = 2.71198;
export const PENT_RADIUS = 1.96579;
export const HEX_CENTER_DIST = 3.89618;
export const HEX_RADIUS = 3.24663;
/** Central spherical core radius (strictly below min shell depth HEX_CENTER_DIST - HEX_RADIUS = 0.64955). */
export const CORE_RADIUS = 0.56;

export const PUZZLE_INFO = {
  name: 'DaYan ShuangFeiYan',
  year: 2018,
  edgeMm: EDGE_MM,
  axes: 16,
  movingPieces: 86,
} as const;

/** Western BOY color scheme matching DaYan ShuangFeiYan stock stickers. */
export const FACE_COLORS: Readonly<Record<'F' | 'B' | 'U' | 'D' | 'R' | 'L', number>> = {
  U: 0xf4f4f0, // White
  D: 0xffd500, // Yellow
  F: 0x009e47, // Green
  B: 0x0046ad, // Blue
  R: 0xc41e3a, // Red
  L: 0xff5800, // Orange
};

/** Distance from a cut sphere's surface within which a sample counts as on the boundary (~0.47 mm). */
export const STRADDLE_TOL = 0.014;
/** Target spacing between sample points on a piece's surface (~2.8 mm; circle boundaries use half). */
export const SAMPLE_SPACING = 0.085;
/** Maximum angle difference (radians) between two stops treated as the same. */
export const ALIGN_TOL = 1e-4;

export const LOOK = {
  plasticColor: 0x16181c,
  gapMm: 0.30,
  /** Cut-edge bevel width vs outer cube-edge rounding (real speedcube outer edges are ~1 mm). */
  bevelMm: 0.42,
  outerEdgeBevelMm: 0.98,
  /** Uniform inset from each filleted piece's flat top plateau (centres every sticker cleanly). */
  stickerInsetMm: 0.82,
  stickerCornerMm: 0.85,
  stickerLiftMm: 0.08,
} as const;

export const TIMING = {
  turnMs: 360,
  blockMs: 420,
} as const;
