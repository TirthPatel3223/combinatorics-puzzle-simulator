/**
 * Constants of the Square-1. Change them here only. docs/square-1.md says where each number comes from.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge. +y is up, +z points at the front.
 */

import type { FaceId } from '../puzzle/pieces';

export const PUZZLE_INFO = {
  name: 'Square-1',
  sizeMm: '57 × 57 × 57',
} as const;

export const EDGE_MM = 57;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Half the height of the middle layer, which is thinner than the other two: 15.9 mm of the 57, measured
 * on the rectified photo. The top and bottom layers share what is left, as the slash trades them.
 */
export const MIDDLE_HALF = 0.28;

/**
 * The WCA scheme as the official scrambler draws it: yellow up and red in front, so red, the darker
 * of the two possible front colours, faces the solver.
 */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  '+y': '#ffd21f', // U yellow
  '-y': '#f4f4f1', // D white
  '+z': '#d51c2f', // F red
  '-z': '#ff7417', // B orange
  '+x': '#10a64e', // R green
  '-x': '#1c86e0', // L blue
};

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.4,
  /** Rounding of the plastic's edges along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.5,
  bevelInnerMm: 0.1,
  /** Black from the edge of the plastic to its sticker, the same on every side: stickers 2.6 mm apart. */
  stickerMarginMm: 1.1,
  stickerRadiusMm: 1.2,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  /** One layer turn or one slash. */
  turnMs: 300,
  /** How fast each step of a scramble plays. */
  scrambleMoveMs: 170,
} as const;
