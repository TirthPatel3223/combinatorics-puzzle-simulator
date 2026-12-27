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
 * The cuts, in cube units [-1, 1]. Fitted to face-on rectified photos that were registered on the eight straight corner cuts
 * only, so that the star, the gap round it and the rounded tips are measured on their own (docs/mfjs-meilong-polaris-cube.md).
 *
 * All cuts are flat or swept surfaces through the whole depth of the puzzle; nothing is hollowed out:
 * - the four Skewb planes through the middle, which end the star centres;
 * - the same planes turned by 60 deg about a corner, (-5, 1, 1)·x = 0, which part a corner from its three edge triangles;
 * - round every corner, the surface that the straight sides of the stars sweep when the corner turns (a hyperboloid), and
 *   further in the cone that touches the three middle planes (render/csg.ts, `starProfile`).
 */
export const PATTERN = {
  /** The sides of a star: 3|u| + |v| = starScale and |u| + 3|v| = starScale. */
  starScale: 0.94,
  /** The sides of the edge triangles along the star: 3|u| + |v| = capScale. */
  capScale: 1.035,
  /** Rounding in the notches of the star, at its tips, at the inner tip of a corner and at that of an edge triangle (mm). */
  starValleyRadiusMm: 3.4,
  starTipRadiusMm: 0.95,
  cornerTipRadiusMm: 1.9,
  edgeTipRadiusMm: 1.4,
  /** The ball in the middle; every piece reaches down to it. */
  coreR: 0.2,
} as const;

export const LOOK = {
  /** Physical gap between adjacent pieces (mm). */
  gapMm: 0.48,
  /** The least gap between a star and a turning corner (mm). It is this small only behind the notches of the star. */
  sweepGapMm: 0.25,
  /** Outer cube edge rounding radius (mm). */
  boxRoundMm: 1.3,
  /** Cut edge rounding radius (mm). */
  cutRoundMm: 0.6,
  /** Steps round a full turn of the swept cuts. */
  sweepSegments: 144,
} as const;

export const TIMING = {
  /** Duration of a 60° corner twist or 120° Skewb turn (ms). */
  turnMs: 300,
  /** Duration per move during scramble playback (ms). */
  scrambleMoveMs: 65,
  /** Number of random Skewb turns in stage 2 of a full scramble. */
  scrambleSkewbTurns: 28,
} as const;
