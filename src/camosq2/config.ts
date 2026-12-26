/**
 * Constants of the Ji Camouflage 2×2×6 SQ2. Change them here only. docs/camouflage-2x2x6-sq2.md says where each number comes from.
 *
 * Model units: the square end is [-1, 1]², so one unit is one of its two cubies. +y is the long axis, +z points at the front.
 */

import type { FaceId } from '../puzzle/pieces';

export const PUZZLE_INFO = {
  name: 'Ji Camouflage 2×2×6 SQ2',
  maker: 'Ji',
} as const;

/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.86;

/**
 * Six layers, each a quarter as thick as the puzzle is wide. A camera fitted to the shop photo of the solved puzzle, with
 * the three heights free, gives 0.515, 0.998 and 1.527 (each within 0.015 or so).
 */
export const HEIGHTS = {
  /** Between the inner wedges and the bricks. */
  inner: 0.5,
  /** Between the bricks and the outer wedges. */
  outer: 1,
  end: 1.5,
} as const;

/** The hole along the axis that the tips of the wedges leave free. */
export const HOLE_RADIUS = 0.1;

/** White up, orange in front, green on the right, as TheCubicle's photo has it. */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  '+y': '#f4f4f1',
  '-y': '#ffb52e',
  '+z': '#ff7631',
  '-z': '#d5203a',
  '+x': '#86c92e',
  '-x': '#5b9be0',
};

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gap: 0.012,
  /** Rounding of the plastic's edges: on the outer faces, and on the cut faces inside. */
  bevelOuter: 0.02,
  bevelInner: 0.006,
  /** Black from the edge of a cell to its sticker, the same on every side. */
  stickerMargin: 0.058,
  stickerRadius: 0.022,
  stickerLift: 0.002,
} as const;

export const TIMING = {
  turnMs: 300,
  /** One 22.5° step of a ring, and what every further step adds. */
  ringMs: 170,
  ringStepMs: 45,
  /** How fast a scramble plays, as a share of the above. */
  scramble: 0.4,
  /** The same for its last stage, the jumble. */
  jumble: 0.85,
} as const;
