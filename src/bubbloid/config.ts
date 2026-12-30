/**
 * Constants of Carl's Bubbloid 5×5×4 (Carl Hoff's corner-turning cuboid, mass-produced by Calvin's
 * Puzzle). Change them here only. docs/bubbloid-5x5x4.md says where each number comes from.
 *
 * Model units: 1 unit is `d`, the width of one middle edge piece. The box is
 * (S+1) × S × (S+1) with S = 2(1+√2), so the two square faces are top and bottom.
 */

export const PUZZLE_INFO = {
  name: "Carl's Bubbloid 5×5×4",
  designer: 'Carl Hoff',
  year: 2012,
  /** Mass-produced size (TwistyPuzzles museum). */
  sizeMm: '74 × 62 × 74',
  movingPieces: 60,
} as const;

/** Side of the cube each corner turns: S = 2(1+√2). The two "4" edges of the box have this length. */
export const S = 2 * (1 + Math.SQRT2);
/** Half the short edges (along y). */
export const A = S / 2;
/** Half the long edges (along x and z). */
export const H = (S + 1) / 2;
/** Radius of every cut sphere: 2 + √2 = S/√2. */
export const CUT_RADIUS = 2 + Math.SQRT2;

/** Millimetres per model unit: 74 × 62 mm gives 12.70 and 12.84. */
export const UNIT_MM = 12.75;
export const MM = 1 / UNIT_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1 / H;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/** White–yellow, green–blue, red–orange opposite, as on the Calvin's sticker set. */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#f4f4f1',
  D: '#ffd21f',
  F: '#10a64e',
  B: '#1c86e0',
  R: '#d51c2f',
  L: '#ff7417',
};

/**
 * Surface look in millimetres. The sticker margins are the least-squares fit to six photographed
 * faces (tools/bubbloid/fit_stickers.py).
 */
export const LOOK = {
  plasticColor: '#131315',
  coreColor: '#0b0b0d',
  /** Space between neighbouring pieces (and the radial clearance of a turning corner). */
  gapMm: 0.3,
  /** Rounding of the box's own edges. */
  boxRoundMm: 1.2,
  /** Rounding where a cut meets a face. */
  edgeRoundMm: 0.8,
  /** Rounding between two cuts. */
  cutRoundMm: 0.35,
  stickerCutMarginMm: 1.38,
  stickerEdgeMarginMm: 1.45,
  stickerCornerMm: 0.35,
  stickerLiftMm: 0.08,
  filletStepMm: 0.55,
  filletArcStepDeg: 15,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Length of a scramble (see scramble.ts for why), and how fast each of its turns plays. */
  scrambleTurns: 300,
  scrambleMoveMs: 30,
} as const;
