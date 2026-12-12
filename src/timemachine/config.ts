/**
 * Constants of the 2x2 Time Machine (stickered SMAZ / Li Chung Man version). Change them here only.
 * docs/time-machine.md says where each number comes from and which ones are estimates.
 *
 * Model units: the 2x2 body is the cube [-1, 1]^3, so one unit is half an edge. +y is up, +z is the front.
 */

export const PUZZLE_INFO = {
  name: '2×2 Time Machine',
  /** Edge of the cube body; the wheels stand about 10 mm proud of it on every face. */
  sizeMm: '50',
} as const;

export const EDGE_MM = 50;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the whole puzzle, wheels included, is about 2.7 wide). */
export const SCENE_SCALE = 0.84;

/** The ring of a wheel has this many numbered sectors. */
export const SECTORS = 12;
export const SECTOR_DEG = 360 / SECTORS;

/**
 * The wheel on every face: a hub of four quarter discs that belong to the four corners, ringed by 12
 * numbered sectors that turn freely. Estimated from the retail photos (a face-on frame was not found):
 * the wheel nearly fills the face, the hub is a little over half its width, the wheel stands about a
 * fifth of the cube's edge proud.
 */
export const WHEEL = {
  hubRadius: 0.52,
  outerRadius: 0.93,
  height: 0.34,
} as const;

/**
 * Standard scheme (white up, green front, red right): the stickered SMAZ sheet has the six colours
 * orange, red, blue, green, yellow and white. Indexed by face: U D F B R L.
 */
export const FACE_COLORS: readonly string[] = [
  '#f4f4f1', // U white
  '#ffd21f', // D yellow
  '#12a550', // F green
  '#1a5fd0', // B blue
  '#d3202f', // R red
  '#ff7a14', // L orange
];

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.35,
  /** Rounding of the plastic's edges. */
  bevelMm: 0.5,
  /** Black from the edge of the plastic to its sticker, the same on every side. */
  stickerMarginMm: 1.0,
  stickerRadiusMm: 1.0,
  stickerLiftMm: 0.06,
  numberColor: '#101012',
} as const;

export const TIMING = {
  /** One layer turn. */
  turnMs: 320,
  /** A dial turn is a short move. */
  dialMs: 220,
  /** How fast each step of a scramble plays. */
  scrambleMoveMs: 150,
} as const;
