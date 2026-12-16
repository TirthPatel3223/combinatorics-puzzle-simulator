/**
 * Constants of the Timur Gear Skewb (Timur Evbatyrov's "Skewb des Soleils", made by Calvin's Puzzle).
 * Change them here only. docs/timur-gear-skewb.md says where each number comes from and which are guesses.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 */

import type { FaceId } from '../puzzle/pieces';

export const PUZZLE_INFO = {
  name: 'Timur Gear Skewb',
  sizeMm: '51 × 51 × 51',
} as const;

/** Museum entry 3918: 51 mm. */
export const EDGE_MM = 51;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * How far the corner gear turns relative to the half that carries it, per 120° turn, as a fraction of
 * that turn, with the opposite sign: the designer says a clockwise turn makes the corner turn "one
 * tooth" anticlockwise, and that six repeats restore the puzzle with the gear flipped after three.
 * A 6-tooth gear moving 60° per 120° turn fits both. GUESS: 60° could also be 180° or 300°.
 */
export const GEAR_STEP = Math.PI / 3;
/** Positions of the corner gear: it has 6 teeth. */
export const GEAR_STATES = 6;

/**
 * Face colours. U red, D orange, F green, B blue, R yellow, L white: the museum photo's front corner
 * reads red (top), green (left), yellow (right), and its opposite faces are orange, blue, white.
 */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  '+y': '#e8402f', // U red
  '-y': '#ff8a1c', // D orange
  '+z': '#19b34a', // F green
  '-z': '#1f86e0', // B blue
  '+x': '#f7e21a', // R yellow
  '-x': '#f4f4f1', // L white
};

export const LOOK = {
  bodyColor: '#141416',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the cube's own edges (a flat chamfer). */
  edgeChamferMm: 1.2,
  /** Black from a piece's edge to its sticker, on every side alike. */
  stickerMarginMm: 1.1,
  stickerRadiusMm: 1.1,
  stickerLiftMm: 0.06,
} as const;

/**
 * The pattern on a face, in the face's own frame: u, v in [-1, 1] across it, the plain (flush) corners at
 * (1, 1) and (-1, -1), the geared ones at (-1, 1) and (1, -1). Lengths are in half edges.
 *
 * The sun is raised above the face, and the cut planes run through the centre, so the star at the top is
 * the star below it scaled up from the centre (a cone slab): that is why, seen face-on, its rays reach over
 * the corners' plastic. Numbers marked FIT are fitted to the photos in docs/timur-gear-skewb.md; the rest
 * are first guesses read off them.
 */
export const LAYOUT = {
  /** How far the star stands above the cube face. */
  sunRise: 0.16,
  /** Radius of the star's disc. */
  sunDisc: 0.34,
  /** Ray length (tip) towards an edge middle, and towards a corner. Corner rays stop at the cut plane. */
  sunRayAxis: 0.62,
  sunRayDiag: 0.68,
  /** Ray width where it leaves the disc, and at its round tip. */
  sunRayBaseW: 0.24,
  sunRayTipW: 0.14,
  /** Valleys between rays are filled to this radius, as moulded plastic is. */
  sunValleyR: 0.05,
  /** The small triangle at an edge middle, fused to the sun: base distance from the centre, half width, apex. */
  tabBase: 0.74,
  tabHalf: 0.19,
  tabApex: 0.95,
  tabRise: 0.1,
  /** The geared corner: its vertex cap (legs), how far its carrier is sunk, and the tab on each edge. */
  capLeg: 0.4,
  carrierSink: 0.1,
  edgeTabFrom: 0.46,
  edgeTabTo: 0.86,
  edgeTabInto: 0.26,
  edgeTabDepth: 0.2,
} as const;

export const TIMING = {
  turnMs: 420,
  /** Length of a scramble, and how fast each of its turns plays. */
  scrambleTurns: 30,
  scrambleMoveMs: 60,
} as const;
