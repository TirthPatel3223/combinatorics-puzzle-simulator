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
/** Teeth of a sun gear (the star has eight rays). */
export const SUN_TEETH = 8;
/**
 * The cap (6 teeth) drives the three suns around its corner (8 teeth each): one cap step turns each of them
 * 6/8 of a step the other way, that is one sun tooth. DERIVED from the tooth counts and from the reports that
 * the suns of the turning half spin as well as the cap; not measured.
 */
export const SUN_STEP = (2 * Math.PI) / SUN_TEETH;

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
 * The sun star and the plain corner's sticker are traced from the photos (outlines.ts). Every sticker sits on
 * a plateau flush with the cube's face, standing on a floor `floorDepth` lower: that is the deep black outline
 * the photos show round every sticker. The rest is read off the photos by eye and tuned in fit_shape.gen.ts.
 */
export const LAYOUT = {
  /** How far the floor between the plateaus lies below the cube face. */
  floorDepth: 0.14,
  /** Black plastic round a sticker on its plateau, before the plateau's own wall. */
  plateauMargin: 0.055,
  /** The geared corner: its vertex cap (legs), how far its carrier is sunk, and the tab on each edge. */
  capLeg: 0.45,
  carrierSink: 0.14,
  /** The small block between a geared corner's cap and the sun: its place down the face diagonal, from the corner (0-1), and its half diagonal. */
  blockAt: 0.352,
  blockHalf: 0.12,
  edgeTabFrom: 0.69,
  edgeTabTo: 0.95,
  edgeTabInto: 0.268,
  edgeTabDepth: 0.2,
};

export const TIMING = {
  turnMs: 420,
  /** Length of a scramble, and how fast each of its turns plays. */
  scrambleTurns: 24,
  scrambleMoveMs: 60,
} as const;
