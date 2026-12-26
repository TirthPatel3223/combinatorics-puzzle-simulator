/**
 * Constants of the Master Face-Turning Octahedron (mf8 Master FTO). Change them here only.
 * docs/master-fto.md says where each number comes from.
 *
 * Model units: the regular octahedron's inscribed sphere has radius 1, so every face plane is
 * n·x = 1, the 6 vertices are √3 from the centre, and the edge length is √6.
 */

export const PUZZLE_INFO = {
  name: 'Master FTO',
  /** mf8 Master FTO: 80 mm edge length (inradius 80/√6 ≈ 32.66 mm, ~65.3 mm face-to-face). */
  sizeMm: '80',
} as const;

/** Edge length in model units (inradius 1 → edge √6). */
export const EDGE = Math.sqrt(6);
/** Model units per millimetre: 80 mm edge length → √6/80 model units/mm. */
export const MM = EDGE / 80;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 0.72;

/**
 * Depth of the outer cut plane on each face: n_f·x = CUT_DEPTH, paired with central equatorial
 * cuts n_f·x = 0 across the four opposite-face axes. At 1/2, the cuts divide every face edge into
 * quarters and every face into 16 equal triangles (128 stickers total).
 *
 * Fitted to rectified photos of the mf8 Master FTO (tools/master-fto/fit.py):
 *   free fit on black-bodied stickered tc_01 (U, R): d = 0.5106
 *   groove fit across 6 stickerless faces (scs_00, scs_01, tc_00): d = 0.5109
 * Snapped to exact 1/2.
 */
export const CUT_DEPTH = 0.5;

/**
 * Standard speedcubing FTO colour scheme (verified on black-bodied mf8 Master FTO tc_01:
 * U white, B blue, R red). Opposite pairs: white/yellow, green/blue, red/orange, purple/grey.
 * Orbit 0 (tetrahedral): U white, F green, BR grey, BL orange.
 * Orbit 1 (tetrahedral): D yellow, B blue, R red, L purple.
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
 * Sticker and body dimensions, fitted to tc_mf8-master-fto_01.jpg (tools/master-fto/fit.py,
 * exact d = 1/2, in mm at 80 mm edge):
 *   margin = 0.0132 * 80 = 1.06 mm
 *   rim    = 0.0142 * 80 = 1.14 mm (nudged to 1.24 mm so stickers clear the rounded outer edge)
 *   radius = 0.0191 * 80 = 1.53 mm
 *   apex   = 0.0392 * 80 = 3.14 mm (2.55 mm clears short corner-sticker sides cleanly)
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.35,
  bevelInnerMm: 0.12,
  /** Black from an ideal cut line to the sticker (fitted: 0.0132 * 80 mm). */
  stickerMarginMm: 1.06,
  /** Black from the octahedron's sharp outer edge to the sticker. */
  stickerRimMm: 1.24,
  /** Radius of the rounded outer edges and vertices. */
  edgeRadiusMm: 1.4,
  vertexRadiusMm: 2.0,
  /** Sticker corner radius (fitted: 0.0191 * 80 mm). */
  stickerRadiusMm: 1.53,
  /** Sticker corner radius next to an octahedron vertex. */
  apexRadiusMm: 2.55,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 280,
  /** Scramble: 5 lines of 10 turns (tools/master-fto/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 5,
  scrambleMoveMs: 55,
} as const;
