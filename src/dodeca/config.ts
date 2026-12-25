/**
 * Constants of the dodecahedra with one cut per axis. Change them here only.
 *
 * Frame of src/megaminx: y up (U), z to the front (F), the inscribed sphere has radius 1. A ball-shaped puzzle has radius 1.
 */

/** Scene units per unit of the frame (a [-1, 1] cube reaches 1.73, the corner of a dodecahedron 1.26 before scaling). */
export const VIEW_SCALE = 1.4;

/**
 * The free sizes, fitted to photos with tools/dodeca/fit.py and seams.py (camera and sizes together). In brackets what
 * each photo gave; docs/dodecahedra-27.md lists the photos.
 */
export const FIT = {
  /** Corner cuts through the diagonals of the faces: exactly 0.9379 (0.944, 0.950). */
  star1: 0.9379,
  /** Face cuts through the diagonals of the neighbouring faces: exactly 0.2361 (0.239). */
  star2: Math.sqrt(5) - 2,
  /** Face cuts through the middles of the faces: exactly 0.4472 (0.456). */
  crystal: 1 / Math.sqrt(5),
  /** Balls round the face axes: height where they cross the axis, and 1 / radius (-0.31 / 0.83, -0.33 / 0.85). */
  curvyStar: { d: -0.318, bend: 0.838 },
  /** Curvy Megaminx: flat at `h`, with a ridge of radius `r` at distance `q` from the axis, its middle at height `z`. */
  evgeniy: { h: 0.7124, r: 0.1201, q: 0.8924, z: 0.7561 },
  /** Rediminx: balls round the corners, from the seams of three photos (0.675 / 1.140, 0.645 / 1.246; prototype 0.611 / 1.378). */
  rediminx: { d: 0.668, bend: 1.165 },
  /** Petal: cones round the edges with their tip behind the centre (0.2877 / -0.551; prototype 0.2851 / -0.554). */
  petal: { angle: 0.287, tip: -0.552 },
  /** Bauhinia Ball: flat cuts (0.7067, 0.7066). */
  bauhiniaBall: 0.7067,
  /** Helicopter Dodecahedron: balls round the edges (0.8745 / 0.485, 0.8746 / 0.475). */
  helicopter: { d: 0.8745, bend: 0.48 },
  /** Clover: lean of the axes from the middle of the edge, cone (0.1711 / 0.286 / 0.050, 0.1712 / 0.281 / 0.026). */
  clover: { lean: 0.1711, angle: 0.2837, tip: 0.038 },
  /** Andromeda: axes at the corners of a snub dodecahedron, exactly; cones (0.395 / 0.030). */
  andromeda: { polar: 0.405611, turn: -0.228746, angle: 0.3947, tip: 0.03 },
} as const;

/** Physical look in millimetres, where a puzzle does not say otherwise. */
export const LOOK = {
  gapMm: 0.12,
  gapBareMm: 0.2,
  stickerLiftMm: 0.12,
  /** On small tiles the border takes this share of the largest circle that fits in them. */
  smallBorder: 0.5,
} as const;

export const TIMING = { moveMs: 340, fastMoveMs: 190, scrambleMoveMs: 80 } as const;
