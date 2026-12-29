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
  /**
   * Clover: the axes are the corners of a truncated dodecahedron, so that all three neighbours of a circle are equally far
   * away (19.39 deg) and cuts line up with each of them: lean = asin(edge / 2 / radius). Both photos were first fitted with
   * it free and gave 0.1711 and 0.1712, 0.1 deg off. Cone 0.286 / 0.050 and 0.281 / 0.026.
   */
  clover: { lean: Math.asin(1 / 5.93889803172), angle: 0.2837, tip: 0.038 },
  /** Andromeda: axes at the corners of a snub dodecahedron, exactly; cones (0.395 / 0.030, 0.378 / -0.020, 0.377 / -0.023; Plus 0.378 / -0.021, 0.371 / -0.044: the same circles, and laid over no better). */
  andromeda: { polar: 0.405610969666734, turn: -0.228749892022033, angle: 0.3947, tip: 0.03 },
  /** Hanoiminx: height of the triangles, 1 / radius of the domed hexagons, cuts of the hexagons and of the triangles (1.163 / 0.400 / 0.470 / 0.813, 1.154 / 0.415 / 0.458 / 0.802). */
  hanoi: { triangle: 1.158, bend: 0.4075, hexagon: 0.464, small: 0.8075 },
  /** LanLan 12-Axis: balls round the axes, and where the pointed corners are cut off (0.694 / 0.255, 0.659 / 0.374, 0.644 / 0.429, prototype 0.685 / 0.311; 1.159, 1.156, 1.149, 1.164).
   * Within that spread they are chosen so that the balls of opposite faces only touch in the middle of a corner's square: four tiles and nothing between them, as on the photos. */
  lanlan: { d: 0.68, bend: 0.4, square: 1.135 },
  /** Constrained Megaminx and AJ Split: the cut under a face; Split: the cut through its layer. */
  constrained: 0.685,
  split: { whole: 0.6854, half: 0.843 },
  /**
   * Multi Dodecahedron: cuts exactly at 1 - 2/sqrt5. The rest is measured on one straight view (museum 06671-04) in distances
   * from the centre: top of the sunken rings, their coloured bars, how far the rings stand in from the cuts, the hollow, the
   * ball inside, its cuts (times its radius), and its dots: sizes, and angles from the middle of a face.
   */
  multi: { cut: 1 - 2 / Math.sqrt(5), top: 0.985, bar: [0.87, 0.96], inset: 0.022, hollow: 0.73, ball: 0.68, inner: 0.6, dots: { middle: 0.073, small: 0.044, edge: 0.3, corner: 0.395 } },
  /**
   * Skewby Multi: cuts through the middle; the inner cuts meet in the middle of every window. The corner pieces lie a little
   * under the rings and have a broad bevel along the puzzle's edges (seen on CubeIn's photo 03; sizes tried on four photos).
   */
  skewby: { window: 0.338, slope: 0.53, hollow: 0.84, ball: 0.83, inner: 1 / Math.sqrt(5), corners: { low: 0.01, edge: 0.08, rim: 0.048 } },
  /**
   * Crazy Megaminxes: how deep the layers are cut, and the radii of the circles on the faces. Planets: flat (0.683 / 0.459,
   * 0.681 / 0.459, 0.674 / 0.457). ShengShou and Calvin's, one set of moulds: 0.584 / 0.381 / 0.426 and 0.611 / 0.271 / 0.422.
   * The mf8 series of 2024: 0.361 / 0.692, 0.364 / 0.684, 0.349 / 0.715, 0.383 / 0.645 on the Triple, 0.356 / 0.702,
   * 0.383 / 0.646, 0.331 / 0.749, 0.395 / 0.617 with one circle.
   */
  crazy: {
    planet: { d: 0.681, radii: [0.458] },
    shengshou: { d: 0.584, bend: 0.381, radii: [0.4235] },
    aj: { d: 0.44, bend: 0.544, radii: [0.376, 0.51] },
    curvy: { d: 0.361, bend: 0.692, radii: [0.4155] },
    triple: { d: 0.361, bend: 0.692, radii: [0.3301, 0.4203, 0.5144] },
  },
  /** Megaminx Ball C1: angles from the axis to the cuts round the pentagons and round the hexagons (tools/dodeca/c1fit.py). */
  hexball: { pentagon: 0.7535, hexagon: 0.7535 },
} as const;

/** Physical look in millimetres, where a puzzle does not say otherwise. */
export const LOOK = {
  gapMm: 0.12,
  gapBareMm: 0.1,
  stickerLiftMm: 0.12,
  /** On small tiles the border takes this share of the largest circle that fits in them. */
  smallBorder: 0.5,
  /** Depth of the pits where a maker left pieces out. */
  pit: 0.16,
  /** How far the pieces round a pit are cut back. */
  pitRadius: 0.036,
} as const;

export const TIMING = { moveMs: 340, fastMoveMs: 190, scrambleMoveMs: 80, scrambleMs: 24000 } as const;
