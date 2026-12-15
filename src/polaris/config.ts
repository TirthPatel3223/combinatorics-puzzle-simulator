/**
 * Constants of the MFJS MeiLong Polaris Cube (MoYu / MoFang JiaoShi, 2019).
 * Change physical & visual parameters here only. docs/mfjs-meilong-polaris-cube.md documents the
 * geometry and photo verification.
 *
 * Model units: the cube is [-1, 1]^3, so 1 unit = half an edge = 28.5 mm on the 57 mm puzzle.
 */

export const PUZZLE_INFO = {
  name: 'MFJS MeiLong Polaris Cube',
  sizeMm: '57 × 57 × 57',
  movingPieces: 38,
  stickers: 78,
} as const;

export const EDGE_MM = 57;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

/**
 * Standard Western MoYu MeiLong stickerless bright color scheme, verified across
 * KewbzUK, DailyPuzzles, SpeedCubeShop, and TheCubicle product photos:
 *   U = White, D = Yellow, F = Green, B = Blue, R = Red, L = Orange.
 */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#f4f4f1',
  D: '#ffd21f',
  F: '#10a64e',
  B: '#1c86e0',
  R: '#d51c2f',
  L: '#ff7417',
};

/**
 * Face pattern constants in normalized cube units [-1, 1]^2 (calibrated to the 4-photo D4 consensus):
 * - A 4-pointed star center sits on each face with tips at (0, +-1), (+-1, 0) and straight arm
 *   boundaries 3|u| + |v| = STAR_ARM (exact Skewb-compatible cut has STAR_ARM = 1, valley at 0.25).
 * - Concave star valleys are rounded with radius STAR_VALLEY_FILLET_MM and tips with STAR_TIP_FILLET_MM.
 * - Each corner cap is cut into 1 corner piece + 3 edge triangles by the three Skewb planes
 *   rotated 60 deg around the corner axis: (-5, 1, 1)·x = CORNER_CUT_OFFSET.
 *   (Exact plane through origin has CORNER_CUT_OFFSET = 0 -> x(y=1) = 0.400; photo consensus puts the
 *    outer crevice at x(y=1) ≈ 0.382, i.e. CORNER_CUT_OFFSET ≈ 0.08.)
 */
export const PATTERN = {
  /** Star boundary constant 3|u| + |v| = starScale (fitted 0.968 gives tip at ~0.93, matching real photos). */
  starScale: 0.968,
  /** Star concave valley rounding radius in mm (measured ~3.4 mm on d4_consensus). */
  starValleyRadiusMm: 3.4,
  /** Star tip rounding radius in mm (measured ~1.35 mm on photos). */
  starTipRadiusMm: 1.35,
  /** Offset c in (-5, 1, 1)·x = c (0 = exact 60°-rotated Skewb plane -> x(y=1)=0.400, zero Skewb collision). */
  cornerCutOffset: 0,
  /** Half-angle (deg) of the deep conical foot under each corner cap (fills all the way to the core). */
  collarDeg: 34.8,
  /** Radius of the central Skewb core sphere (normalized units; pieces extend all the way down to this core). */
  coreR: 0.46,
  /** Outer radius where the wide 34.8° collar transitions cleanly to the outer cap shell. */
  mechR: 0.92,
  /** Thickness of the cantilevered star arms near the face surface (mm). */
  starArmThickMm: 0.38,
  /** Thickness of the outer corner/edge shell above the internal tracks (mm). */
  capShellThickMm: 5.5,
} as const;

export const LOOK = {
  coreColor: '#121316',
  /** Physical gap between adjacent pieces (mm). */
  gapMm: 0.48,
  /** Outer cube edge rounding radius (mm). */
  boxRoundMm: 0.85,
  /** Cut edge rounding radius (mm). */
  cutRoundMm: 0.42,
  /** Subtle darkening factor on inner walls and undersides of stickerless plastic so seams read crisply. */
  wallShade: 0.84,
  underShade: 0.66,
  /** Fillet tessellation resolution. */
  filletStepMm: 0.65,
  filletArcStepDeg: 18,
  coneSegments: 48,
} as const;

export const TIMING = {
  /** Duration of a 60° corner twist or 120° Skewb turn (ms). */
  turnMs: 300,
  /** Duration per move during scramble playback (ms). */
  scrambleMoveMs: 65,
  /** Number of random Skewb turns in stage 2 of a full scramble. */
  scrambleSkewbTurns: 28,
} as const;
