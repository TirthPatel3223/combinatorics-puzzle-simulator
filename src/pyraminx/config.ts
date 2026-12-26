/**
 * Constants of the Pyraminx. Change them here only. docs/pyraminx.md says where each number comes from.
 *
 * Model units: the tetrahedron's inscribed sphere has radius 1, so a face plane is n·x = 1, a vertex is
 * 3 from the centre, the altitude is 4 and the edge 2√6.
 */

export const PUZZLE_INFO = {
  name: 'Pyraminx',
  sizeMm: 'about 98',
} as const;

/** Edge length in model units. */
export const EDGE = 2 * Math.sqrt(6);
/** Model units per millimetre: an edge is about 98 mm. */
export const MM = EDGE / 98;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.62;

/**
 * Depths of the two cuts of every vertex, as fractions of the altitude measured from that vertex: the
 * small tip, and the layer that a U, L, R or B turn carries (tip, axial piece and three edges).
 *
 * Fitted to seven photos of a Meffert's Pyraminx, each showing two faces (tools/pyraminx/fit.py, fitted
 * on two photos, the rest held out). The two depths are free in the fit and come out as 0.333 and
 * 0.662, with a sharp peak, so they are exactly one and two thirds: nine equal triangles on a face.
 */
export const TIP_DEPTH = 1 / 3;
export const LAYER_DEPTH = 2 / 3;

/** The standard (WCA scramble program) colours, by face: the face opposite U, L, R and B. */
export const FACE_COLORS: readonly string[] = [
  '#ffd21f', // D  yellow
  '#1c5fd0', // R  blue
  '#d51c2f', // L  red
  '#10a64e', // F  green
];

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.6,
  bevelInnerMm: 0.12,
  /** Black from a cut line to the sticker (fitted). */
  stickerMarginMm: 1.6,
  /** Black from the tetrahedron's own (sharp) edge to the sticker (fitted). */
  stickerRimMm: 2.9,
  /** Radius of the rounded edges, and of the rounder vertices. The photos' outline fits about 2 mm. */
  edgeRadiusMm: 2,
  vertexRadiusMm: 2.5,
  stickerRadiusMm: 1.6,
  /** The sticker corner that sits at a vertex of the puzzle. */
  apexRadiusMm: 1.8,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 260,
  /** How fast each turn of a scramble plays. */
  scrambleMoveMs: 110,
} as const;
