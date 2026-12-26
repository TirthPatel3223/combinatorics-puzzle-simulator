/**
 * Constants of the Master Corner-Turning Octahedron (ZePuzzles Master CTO). Change them here only.
 * docs/master-cto.md says where each number comes from.
 *
 * Model units: the regular octahedron's inscribed sphere has radius 1, so every face plane is
 * n·x = 1, the 6 vertices are √3 from the centre, and the edge length is √6.
 */

export const PUZZLE_INFO = {
  name: 'Master CTO',
  /** ZePuzzles Master CTO (PETG 3D printed, tiled): ~85 mm edge length. */
  sizeMm: 'about 85',
} as const;

/** Edge length in model units (inradius 1 → edge √6). */
export const EDGE = Math.sqrt(6);
/** Model units per millimetre: 85 mm edge → √6/85 model units/mm. */
export const MM = EDGE / 85;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.72;

/**
 * Cut depths along each vertex axis (measured from the centre toward the vertex, where the vertex
 * is at distance 1 of the vertex half-axis √3):
 *   1/4: 3-layer deep cut (carries face centres and middle edges)
 *   1/2: 2-layer cut (carries the 4-arm hub and outer wing edges)
 *   3/4: outer tip cut (carries the 4-coloured tip alone)
 *
 * Fitted to ZePuzzles Master CTO photos (tools/master-cto/fit.py): free tile fit converges to
 * 0.2526, 0.5047, 0.7589, snapping to exact 1/4, 1/2, 3/4 (soft Dice 0.9305).
 */
export const CUT_DEPTHS: readonly [number, number, number] = [1 / 4, 1 / 2, 3 / 4];

/**
 * Standard octahedron colour scheme verified on ZePuzzles Master CTO photos
 * (dev-assets/master-cto/photos/): white/yellow, red/orange, green/blue, purple/grey.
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
 * Tile and body dimensions fitted to ZePuzzles Master CTO photos (tools/master-cto/fit.py +
 * tools/master-cto/layover.py, snapped 1/4, 1/2, 3/4 cuts, in mm at 85 mm edge):
 *   margin = 1.15 mm (tile-to-cut gap; raw fit 1.33 mm corrected for lifted PETG tiles)
 *   rim    = 1.85 mm (tile-to-outer-edge; > EDGE_FLAT = 1.41 mm so zero edge overhang)
 *   radius = 1.30 mm (tile interior corner fillet)
 *   apex   = 1.85 mm (tile vertex fillet)
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.35,
  bevelInnerMm: 0.12,
  /** Black from an ideal cut line to the tile. */
  stickerMarginMm: 1.15,
  /** Black from the octahedron's sharp outer edge to the tile. */
  stickerRimMm: 1.85,
  /** Radius of the rounded outer edges and vertices (chunky PETG 3D-printed body). */
  edgeRadiusMm: 2.0,
  vertexRadiusMm: 3.0,
  /** Tile corner radius. */
  stickerRadiusMm: 1.3,
  /** Tile corner radius next to an octahedron vertex. */
  apexRadiusMm: 1.85,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 280,
  /** Scramble: 4 lines of 10 random 2- and 3-layer turns + tips (tools/master-cto/mixing.gen.ts). */
  scrambleLines: 4,
  scrambleMoveMs: 60,
} as const;
