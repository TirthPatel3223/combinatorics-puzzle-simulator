export type AxisFaceId = 'L' | 'U' | 'F' | 'B' | 'D' | 'R';
export type CubeFaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

/**
 * Axis turn order and cube face order.
 * Axes 0..5 correspond to the D3 orbit of (-12, 5, -2)·x = 7, ordered by closest cube face:
 *   0: L (-X), 1: U (+Y), 2: F (+Z), 3: B (-Z), 4: D (-Y), 5: R (+X).
 */
export const AXIS_ORDER: readonly AxisFaceId[] = ['L', 'U', 'F', 'B', 'D', 'R'] as const;
export const FACE_ORDER: readonly CubeFaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

export const PUZZLE_INFO = {
  id: 'pitcher-insanity-cube',
  name: 'Pitcher Insanity Cube',
  designer: 'David Pitcher',
  manufacturer: "Calvin's Puzzle",
  year: 2015,
  edgeMm: 70,
  movingPieces: 17,
  totalPieces: 18,
  stickersPerFace: 7,
  totalStickers: 42,
} as const;

/** Edge length of the real puzzle in mm (Jim Storer archive: 2+3/4" ≈ 70 mm). */
export const EDGE_MM = 70;

/** Half-extent of the normalized cube `[-1, 1]^3` per millimetre. */
export const MM = 2 / EDGE_MM;

/**
 * Exact D3-symmetric base cut plane (-(2+√2), √2, -(2-√2))·x = 2 on [-1, 1]^3:
 * passes through polar edge (-(6-4√2), +1, +1) and equatorial pinch points P2=(0, +1, -1), P3=(-1, -1, 0),
 * leaving all 3 equatorial midpoints P1=(+1,0,+1), P2, P3 on the outer boundary of the hidden core,
 * and satisfying exact zero-straddle alignment at Stop 1 = arccos(1/8) and Stop 2 = arccos(-3/4)
 * with 2*Stop2 + Stop1 = 360°.
 */
export const BASE_NORMAL: readonly [number, number, number] = [
  -(2 + Math.SQRT2),
  Math.SQRT2,
  -(2 - Math.SQRT2),
];
export const BASE_OFFSET = 2;

/** Straddle tolerance for cut-plane legality (units in [-1, 1]^3). */
export const STRADDLE_TOL = 0.01;

/** Strict exact-coplanarity tolerance for solved/unscrambled checks and exact alignment. */
export const EXACT_TOL = 1e-5;

/** Maximum allowed overlap during swept rotation checks before a piece blocks a turn. */
export const OVERLAP_TOL = 0.015;

/** Angular step (degrees) for brute/continuous collision and stop-window sweeps. */
export const SWEEP_STEP_DEG = 2;

/**
 * Canonical color scheme matching Calvin's mass-produced black-body Pitcher Insanity Cube:
 *   F (+Z, front) = White (CALVIN'S logo corner at (-1,+1,+1))
 *   B (-Z, back)  = Yellow (Pitcher signature corner at (+1,-1,-1))
 *   U (+Y, top)   = Orange
 *   D (-Y, down)  = Red
 *   R (+X, right) = Blue
 *   L (-X, left)  = Green
 */
export const FACE_COLORS: Readonly<Record<CubeFaceId, number>> = {
  F: 0xf5f5f2, // White
  B: 0xffd21f, // Yellow
  U: 0xff6a13, // Orange
  D: 0xd0142c, // Red
  R: 0x1557d6, // Blue
  L: 0x11a94f, // Green
};

export interface InsanityLookDims {
  bodyColor: number;
  coreColor: number;
  gapMm: number;
  coreInsetMm: number;
  bevelOuterMm: number;
  bevelCutMm: number;
  stickerOuterMarginMm: number;
  stickerCutMarginMm: number;
  stickerLiftMm: number;
  stickerCornerMm: number;
}

export const LOOK: InsanityLookDims = {
  bodyColor: 0x16181d,
  coreColor: 0x101216,
  gapMm: 0.45,
  coreInsetMm: 0.55,
  bevelOuterMm: 0.65,
  bevelCutMm: 0.4,
  stickerOuterMarginMm: 1.85,
  stickerCutMarginMm: 1.05,
  stickerLiftMm: 0.06,
  stickerCornerMm: 0.85,
};

/** Most turns of the jumbling walk at the end of a scramble, after the cube-shape mixing algorithms. */
export const SCRAMBLE_LENGTH = 30;

export const TIMING = {
  turnMs: 320,
  scrambleStepMs: 85,
  undoStepMs: 180,
} as const;
