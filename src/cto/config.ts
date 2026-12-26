/**
 * Constants of the Corner-Turning Octahedron (DianSheng Galaxy CTO). Change them here only.
 * docs/cto.md says where each number comes from.
 *
 * Model units: the regular octahedron's inscribed sphere has radius 1, so every face plane is
 * n·x = 1, the 6 vertices are √3 from the centre, and the edge length is √6.
 */

export const PUZZLE_INFO = {
  name: 'Corner-Turning Octahedron',
  /** DianSheng Galaxy CTO: 65 mm edge length. */
  sizeMm: '65',
} as const;

/** Edge length in model units (inradius 1 → edge √6). */
export const EDGE = Math.sqrt(6);
/** Model units per millimetre: 65 mm edge → √6/65 model units/mm. */
export const MM = EDGE / 65;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.72;

/**
 * Cut depths along each vertex axis (measured from the centre toward the vertex, where the vertex
 * is at distance 1 of the vertex half-axis √3):
 *   1/3: deep corner cut (carries the 2nd ring of 4 edges + 4-arm hub)
 *   2/3: outer tip cut (carries the 4-coloured tip alone)
 *
 * Fitted to grooves on 8 rectified DianSheng Galaxy CTO faces (tools/cto/fit.py): free groove fit
 * converges to 0.3412 and 0.6823, snapping to exact 1/3 and 2/3 (body-flats Dice 0.9747).
 */
export const CUT_DEPTHS: readonly [number, number] = [1 / 3, 2 / 3];

/**
 * Modern octahedron colour scheme verified on DianSheng Galaxy CTO photos (dev-assets/cto/photos/):
 * Opposite pairs: white/yellow, red/orange, green/blue, purple/grey.
 * Around front vertex F (+z) clockwise: UFL purple → UFR white → DFR red → DFL green.
 * Indexed to match FACES in geometry.ts.
 */
export const FACE_COLORS: readonly string[] = [
  '#f4f4f1', // UFR  white
  '#d51c2f', // DFR  red
  '#10a64e', // DFL  green
  '#7b3fb8', // UFL  purple
  '#1c5fd0', // UBR  blue
  '#8d9096', // DBR  grey
  '#ffd21f', // DBL  yellow
  '#ff7417', // UBL  orange
];

/**
 * Body rounding matched to DianSheng Galaxy CTO piece grooves (tools/cto/fit.py), with uniform
 * site sticker margins (~1.6% / 2.3% of 65 mm edge) keeping every sticker strictly on the flat face.
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.35,
  bevelInnerMm: 0.12,
  /** Black from an ideal cut line to the sticker. */
  stickerMarginMm: 1.05,
  /** Black from the octahedron's sharp outer edge to the sticker. */
  stickerRimMm: 1.5,
  /** Radius of the rounded outer edges and vertices. */
  edgeRadiusMm: 1.4,
  vertexRadiusMm: 1.8,
  /** Sticker corner radius. */
  stickerRadiusMm: 1.35,
  /** Sticker corner radius next to an octahedron vertex. */
  apexRadiusMm: 1.75,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 260,
  /** Scramble: 2 lines of 10 deep turns + tips (tools/cto/mixing.gen.ts). */
  scrambleLines: 2,
  scrambleMoveMs: 75,
} as const;
