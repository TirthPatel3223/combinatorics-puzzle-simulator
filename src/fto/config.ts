/**
 * Constants of the Face-Turning Octahedron (FTO). Change them here only. docs/fto.md says where
 * each number comes from.
 *
 * Model units: the regular octahedron's inscribed sphere has radius 1, so every face plane is
 * n·x = 1, the 6 vertices are √3 from the centre, and the edge length is √6.
 */

export const PUZZLE_INFO = {
  name: 'Face-Turning Octahedron',
  /** QiYi Magnetic FTO (60 mm face-to-face height → √6·30 ≈ 73.5 mm edge); DaYan FTO is ~72 mm. */
  sizeMm: 'about 73',
} as const;

/** Edge length in model units (inradius 1 → edge √6). */
export const EDGE = Math.sqrt(6);
/** Model units per millimetre: 60 mm between opposite faces (inradius 30 mm) → 1/30 model units/mm. */
export const MM = 1 / 30;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.72;

/**
 * Depth of every cut: the plane n_f·x = CUT_DEPTH is parallel to face f, with 1 the face itself.
 * At 1/3, the cuts pass through the face centres and divide every face into nine equal triangles.
 *
 * Fitted to rectified photos of the QiYi FTO (tools/fto/fit.py): free fit converges to 0.3383,
 * snapping to exact 1/3.
 */
export const CUT_DEPTH = 1 / 3;

/**
 * Modern speedcubing FTO colour scheme (DaYan, DianSheng, QiYi, ShengShou), by face index
 * (see geometry.ts FACES). Opposite pairs: white/yellow, green/blue, red/orange, purple/grey.
 * Orbit 1 (tetrahedral): U white, F green, BR grey, BL orange.
 * Orbit 2 (tetrahedral): D yellow, B blue, R red, L purple.
 */
export const FACE_COLORS: readonly string[] = [
  '#f4f4f1', // U   white
  '#10a64e', // F   green
  '#d51c2f', // R   red
  '#7b3fb8', // L   purple
  '#1c5fd0', // B   blue
  '#ffd21f', // D   yellow
  '#8d9096', // BR  grey
  '#ff7417', // BL  orange
];

/**
 * Sticker and body dimensions, fitted to photos of the QiYi Magnetic Tiled FTO (tools/fto/fit.py,
 * exact 1/3 cut, in mm at 60 mm face-to-face / 73.5 mm edge):
 *   margin = 0.0150 * 73.5 = 1.10 mm
 *   rim    = 0.0222 * 73.5 = 1.63 mm
 *   radius = 0.0199 * 73.5 = 1.46 mm
 *   apex   = 0.0260 * 73.5 = 1.91 mm
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.35,
  bevelInnerMm: 0.12,
  /** Black from an ideal cut line to the sticker (fitted: 0.0150 * 73.48 mm). */
  stickerMarginMm: 1.1,
  /** Black from the octahedron's sharp outer edge to the sticker (fitted: 0.0222 * 73.48 mm). */
  stickerRimMm: 1.63,
  /** Radius of the rounded outer edges and vertices. */
  edgeRadiusMm: 1.5,
  vertexRadiusMm: 2.0,
  /** Sticker corner radius (fitted: 0.0199 * 73.48 mm). */
  stickerRadiusMm: 1.46,
  /** Sticker corner radius next to an octahedron vertex (fitted: 0.0260 * 73.48 mm). */
  apexRadiusMm: 1.91,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 280,
  /** Scramble: 3 lines of 10 random face turns (tools/fto/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 3,
  scrambleMoveMs: 75,
} as const;
