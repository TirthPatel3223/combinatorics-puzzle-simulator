/**
 * Constants of the Master Pyraminx. Change them here only. docs/master-pyraminx.md says where each
 * number comes from.
 *
 * Model units: the tetrahedron's inscribed sphere has radius 1, so a face plane is n·x = 1, a vertex is
 * 3 from the centre, the altitude is 4 and the edge 2√6.
 */

export const PUZZLE_INFO = {
  name: 'Master Pyraminx',
  sizeMm: 'about 108',
} as const;

/** Edge length in model units. */
export const EDGE = 2 * Math.sqrt(6);
/** Model units per millimetre: an edge is about 108 mm (the QiYi Master Pyraminx). */
export const MM = EDGE / 108;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.62;

/**
 * Depths of the three cuts of every vertex, as fractions of the altitude measured from that vertex:
 * below the tip, below the second layer and below the third. The face opposite carries what is left.
 *
 * Fitted to photos (tools/master-pyraminx/fit.py): left free they come out as 0.261, 0.503 and 0.746,
 * and exact quarters score higher than that over all the photos, each with a sharp peak: sixteen equal
 * triangles on a face.
 */
export const CUT_DEPTHS: readonly [number, number, number] = [1 / 4, 1 / 2, 3 / 4];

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
  stickerMarginMm: 1.85,
  /** Black from the tetrahedron's own (sharp) edge to the sticker (fitted). */
  stickerRimMm: 2.5,
  /** Radius of the rounded edges, and of the rounder vertices: stickers stop short of the rounding. */
  edgeRadiusMm: 1.7,
  vertexRadiusMm: 2.2,
  stickerRadiusMm: 0.55,
  /** The sticker corner that sits at a vertex of the puzzle. */
  apexRadiusMm: 1.7,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 260,
  /** How fast each turn of a scramble plays. */
  scrambleMoveMs: 110,
} as const;
