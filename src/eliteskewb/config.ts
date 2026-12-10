/**
 * Constants of the MF8 Elite Skewb Cube. Change them here only. docs/mf8-elite-skewb-cube.md says
 * where each number comes from.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 */

import type { FaceId } from '../puzzle/pieces';

export const PUZZLE_INFO = {
  name: 'MF8 Elite Skewb Cube',
  sizeMm: '66 × 66 × 66',
} as const;

export const EDGE_MM = 66;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Cut offset. Every body diagonal d = (±1, ±1, ±1) carries the three planes d·x = -CUT, 0, +CUT.
 * Fitted to three independent photos of the real puzzle: 0.501, 0.502, 0.501.
 */
export const CUT = 0.5;

/** White–yellow, green–blue, red–orange opposite: the scheme of the stickered puzzle. */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  '+y': '#f4f4f1', // U white
  '-y': '#ffd21f', // D yellow
  '+z': '#10a64e', // F green
  '-z': '#1c86e0', // B blue
  '+x': '#d51c2f', // R red
  '-x': '#ff7417', // L orange
};

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic's edges along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.7,
  bevelInnerMm: 0.12,
  /** Black from a cut line to the sticker, on every cut side alike. */
  stickerMarginMm: 1.2,
  /**
   * Black from the cube's own edge to the sticker, as the photos show it. The real cube's edges are
   * well rounded: the flat of a face stops this far in, less the same flat border as along the cuts.
   */
  stickerEdgeMarginMm: 2.3,
  stickerRadiusMm: 1.7,
  /** The small triangles take a tighter corner, or they would turn into dots. */
  triangleRadiusMm: 1,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Length of a scramble (see scramble.ts for why), and how fast each of its turns plays. */
  scrambleTurns: 100,
  scrambleMoveMs: 45,
} as const;
