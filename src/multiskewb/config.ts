/**
 * Constants of the YuXin Multi-Skewb Cube (Grégoire Pfennig's design, mass-produced by YuXin in 2017
 * as the "Multi Cube"). Change them here only. docs/yuxin-multi-skewb-cube.md says where each number
 * comes from.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 */

export const PUZZLE_INFO = {
  name: 'YuXin Multi-Skewb Cube',
  sizeMm: '60 × 60 × 60',
  movingPieces: 58,
} as const;

export const EDGE_MM = 60;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * The outer shell's eight cut planes: s·p = CUT, where s = (±1, ±1, ±1) are the corner's signs.
 * Opposite corners give the two cuts of one axis (a Master Skewb). Fitted on a face-on video frame.
 */
export const CUT = 0.22;

/**
 * The inner ball: radius, and the half-angle of its eight cut cones about the corner directions. The
 * radius is fitted on the ball seen through a window at an angle in a product photo (layover.py), the
 * angle on a photo of the mechanism.
 */
export const BALL_RADIUS = 0.76;
export const INNER_ANGLE_DEG = 48.24;
/** Inside radius of the outer shell, just clear of the ball. */
export const SHELL_RADIUS = 0.78;
/**
 * The floor under the grooves (the real puzzle's mechanism fills that space): each shell piece carries
 * a thin dark band between these radii, between the ball's stickers and the shell, that reaches `grow`
 * past each cut, so that neighbours overlap under every groove and only the windows look in.
 */
export const BACKING = { inner: 0.765, outer: 0.778, grow: 0.02 };
/** Radius of the solid middle of the core. */
export const CORE_RADIUS = 0.3;

/**
 * The window through each face centre: a square turned 45° to the face, given by half its side and
 * the radius of its corners.
 */
export const WINDOW_HALF = 0.29;
export const WINDOW_ROUND = 0.11;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/** The standard scheme, as on the real puzzle: white–yellow, green–blue, red–orange opposite. */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#f4f4f1',
  D: '#ffd21f',
  F: '#10a64e',
  B: '#1c86e0',
  R: '#d51c2f',
  L: '#ff7417',
};

const GAP_MM = 0.6;
const BOX_ROUND_MM = 0.9;
const CUT_ROUND_MM = 0.4;
/** Black plastic left around every sticker, from the edge of its (shrunk) plastic face. */
const STICKER_MARGIN_MM = 1.35;

export const LOOK = {
  plasticColor: '#131315',
  coreColor: '#0b0b0d',
  /** Space between neighbouring pieces. */
  gapMm: GAP_MM,
  /** Rounding of the cube's own edges. */
  boxRoundMm: BOX_ROUND_MM,
  /** Rounding of the outer pieces where cuts meet faces and each other. */
  cutRoundMm: CUT_ROUND_MM,
  stickerMarginMm: STICKER_MARGIN_MM,
  stickerCornerMm: 0.6,
  stickerLiftMm: 0.08,
  /** The black margin on the ball, as an angle from the cut cone; the small centre square needs less. */
  ballMarginDeg: 2.8,
  ballCentreMarginDeg: 1.8,
  /** Where a corner's ball sticker stops, as an angle from the corner direction (the screw is inside). */
  ballCornerInnerDeg: 25.7,
  /** Where an edge's ball sticker stops, as an angle from the face's middle. */
  ballEdgeOuterDeg: 35.3,
  /** Rounding of the ball stickers' corners. */
  ballStickerCornerDeg: 1.6,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Length of a scramble (see scramble.ts for why), and how fast each of its turns plays. */
  scrambleTurns: 80,
  scrambleMoveMs: 60,
} as const;
