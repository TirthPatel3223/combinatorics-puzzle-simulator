/**
 * Constants of the DaYan 7x7 Skewb (the museum's "Seven Cube"). Change them here only.
 * docs/dayan-7x7-skewb.md says where each number comes from.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 */

import type { FaceId } from '../puzzle/pieces';

export const PUZZLE_INFO = {
  name: 'DaYan 7x7 Skewb',
  sizeMm: '59 × 59 × 59',
} as const;

export const EDGE_MM = 59;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Cuts. Every body diagonal d = (±1, ±1, ±1) carries the planes d·x = 0 (the Skewb's own cut through
 * the centre), ±COMPY (the Compy Cube's shallow corner turn) and ±TIP (the cut that frees the corner
 * tips). On a face they leave grooves along x ± y = ±(COMPY-1), ±1, ±(TIP-1): with COMPY = 4/3 and
 * TIP = 8/3 those are ±1/3, ±1, ±5/3, the even 2/3 pitch measured on the photos (seven strips across,
 * hence "7x7"). COMPY + TIP = 4 puts the inner and outer grooves on the cube's edges at the same points.
 */
export const COMPY = 4 / 3;
export const TIP = 8 / 3;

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
  bevelOuterMm: 0.5,
  bevelInnerMm: 0.12,
  /** Black from a cut line to the sticker, on every cut side alike. */
  stickerMarginMm: 0.9,
  /**
   * Black from the cube's own edge to the sticker, as the photos show it. The real cube's edges are
   * well rounded: the flat of a face stops this far in, less the same flat border as along the cuts.
   */
  stickerEdgeMarginMm: 1.8,
  stickerRadiusMm: 1.5,
  /** The small triangles take a tighter corner, or they would turn into dots. */
  triangleRadiusMm: 1,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Length of a scramble (see scramble.ts for why), and how fast each of its turns plays. */
  scrambleTurns: 60,
  scrambleMoveMs: 45,
} as const;
