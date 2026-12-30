/**
 * Constants of the LanLan Mosaic Cube (the curved version, also sold as the Curvy Mosaic Cube).
 * Change them here only. docs/lanlan-mosaic-cube.md says where each number comes from.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 */

export const PUZZLE_INFO = {
  name: 'LanLan Mosaic Cube',
  sizeMm: '57 × 57 × 57',
  movingPieces: 52,
} as const;

export const EDGE_MM = 57;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/** Radius of a corner's shallow cut sphere: neighbouring ones touch at the middle of an edge. */
export const TIP_RADIUS = 1;
/** Radius of a corner's deep cut sphere: opposite ones on a face touch at its middle. */
export const DEEP_RADIUS = Math.SQRT2;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/** White–yellow, green–blue, red–orange opposite, matching the corner views in the shop photos. */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#f4f4f1',
  D: '#ffd21f',
  F: '#10a64e',
  B: '#1c86e0',
  R: '#d51c2f',
  L: '#ff7417',
};

const GAP_MM = 0.3;
const BOX_ROUND_MM = 0.9;
const EDGE_ROUND_MM = 0.5;
/** Black plastic left around every sticker, from where the flat of the piece's face ends. */
const STICKER_MARGIN_MM = 1.2;

export const LOOK = {
  plasticColor: '#131315',
  coreColor: '#0b0b0d',
  /** Space between neighbouring pieces (and the radial clearance of a turning part). */
  gapMm: GAP_MM,
  /** Rounding of the cube's own edges. */
  boxRoundMm: BOX_ROUND_MM,
  /** Rounding where a cut meets a face. */
  edgeRoundMm: EDGE_ROUND_MM,
  /** Rounding between two cuts. */
  cutRoundMm: 0.3,
  stickerMarginMm: STICKER_MARGIN_MM,
  /** The same margin measured from a cut surface and from a sharp cube edge. */
  stickerCutMarginMm: GAP_MM / 2 + EDGE_ROUND_MM + STICKER_MARGIN_MM,
  stickerEdgeMarginMm: BOX_ROUND_MM + STICKER_MARGIN_MM,
  stickerCornerMm: 0.45,
  stickerLiftMm: 0.08,
  filletStepMm: 0.55,
  filletArcStepDeg: 15,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Length of a scramble (see scramble.ts for why), and how fast each of its turns plays. */
  scrambleTurns: 120,
  scrambleMoveMs: 50,
} as const;
