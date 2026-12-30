/**
 * Constants of Carl's Bubbloid 4×4×5 (Carl Hoff's Bubbloid 122, a corner-turning cuboid mass-produced
 * by Calvin's Puzzle). Change them here only. docs/bubbloid-4x4x5.md says where each number comes from.
 *
 * Model units: 1 unit is `d`, the width of one middle edge piece. The box is
 * S × (S+1) × S with S = 2(1+√2): the two 4×4 faces are top and bottom, the four 4×5 faces stand
 * on the long (vertical) edges.
 */

export const PUZZLE_INFO = {
  name: "Carl's Bubbloid 4×4×5",
  designer: 'Carl Hoff',
  year: 2016,
  /** Estimated from the unit below: the same piece size as the 5×5×4 (not measured on this puzzle). */
  sizeMm: '≈ 62 × 74 × 62',
  movingPieces: 52,
} as const;

/** Side of the cube each corner turns: S = 2(1+√2). The eight "4" edges of the box have this length. */
export const S = 2 * (1 + Math.SQRT2);
/** Half the short edges (along x and z). */
export const A = S / 2;
/** Half the long edges (along y). */
export const H = (S + 1) / 2;
/** Radius of every cut sphere: 2 + √2 = S/√2. */
export const CUT_RADIUS = 2 + Math.SQRT2;

/** Millimetres per model unit, taken from the 5×5×4 (74 × 62 mm gives 12.70 and 12.84). */
export const UNIT_MM = 12.75;
export const MM = 1 / UNIT_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 tall). */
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
  scrambleTurns: 200,
  scrambleMoveMs: 30,
} as const;
