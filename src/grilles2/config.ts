/**
 * Constants of MF8 Grilles 2 (Grilles Cube II). Change them here only. docs/mf8-grilles-2.md says what
 * is measured and what is still a guess.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 *
 * PROVISIONAL: the face-slab offset and the two corner radii are estimates, not fitted to photos yet.
 * They are the only geometry numbers in the app, and each one is labelled in the research doc.
 */

export const PUZZLE_INFO = {
  name: 'MF8 Grilles 2',
  sizeMm: '66 × 66 × 66',
} as const;

export const EDGE_MM = 66;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Face slabs: each face layer is the part of the cube beyond ±FACE_PLANE. 1/3 gives a 3×3 layout.
 * PROVISIONAL (not yet fitted to photos).
 */
export const FACE_PLANE = 1 / 3;

/**
 * Corner cut spheres, centred on each cube vertex. The shallow one ("tip") and the deep one. The deep
 * radius must stay below 1 + FACE_PLANE, so that no far corner's sphere reaches into a face slab: then
 * every face turn carries whole cells and the puzzle is doctrinaire. PROVISIONAL.
 */
export const TIP_RADIUS = 1;
export const DEEP_RADIUS = 1.25;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/**
 * Sticker colours. U green, R orange and L white follow the solved photos (dev-assets/grilles-2/photos).
 * D, F and B are not yet confirmed by a photo and are placeholders.
 */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#10a64e',
  D: '#ffd21f',
  F: '#d51c2f',
  B: '#1c86e0',
  R: '#ff7417',
  L: '#f4f4f1',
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
  stickerCornerMm: 1,
  stickerLiftMm: 0.08,
  filletStepMm: 0.55,
  filletArcStepDeg: 15,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Length of a scramble, and how fast each of its turns plays. */
  scrambleTurns: 100,
  scrambleMoveMs: 50,
} as const;
