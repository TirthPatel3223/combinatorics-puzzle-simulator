/**
 * Constants of Meffert's 4D8. Change them here only. docs/mefferts-4d8.md says where each number comes from.
 *
 * Model units: every coloured side lies in a plane ±x±y±z = 1 of the cube's frame, so the eight planes make an
 * eight-pointed star (a stella octangula), and the puzzle is that star with its points cut off.
 */

export const PUZZLE_INFO = {
  name: "Meffert's 4D8",
  sizeMm: '67',
} as const;

/** Where the tips stand on the turning pieces, and where their points are cut off: |x|+|y|+|z| there (fitted). */
export const BASE_SUM = 1.124;
export const CAP_SUM = 2.231;

/** Model units per millimetre: 67.3 mm from the corner of one tip to the opposite one. */
export const MM = (2 * Math.hypot((CAP_SUM - 1) / 2, (CAP_SUM - 1) / 2, 1)) / 67.3;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.98;

/** The four colours, one per pair of opposite planes: +++, -++, ++-, +-+ (from the shop's photos). */
export const COLORS: readonly string[] = ['#f7808e', '#ff8a1c', '#5cc42c', '#0f52d2'];

export const LOOK = {
  bodyColor: '#131315',
  /** Rounding of the tips' edges and of the turning pieces' edges (the pieces touch: the rounding shows the seams). */
  bevelTipMm: 1,
  bevelBaseMm: 0.6,
  /** Black from the edge of a tip to its three side stickers, and to the small one on its cut-off point (both fitted). */
  borderSideMm: 2.1,
  borderCapMm: 1.15,
  stickerRadiusMm: 0.92,
  stickerLiftMm: 0.06,
  /** A ball inside, so no light shows through between the pieces. Never seen. */
  coreRadius: 0.55,
} as const;

export const TIMING = {
  turnMs: 260,
  /** How fast each turn of a scramble plays. */
  scrambleMoveMs: 120,
} as const;
