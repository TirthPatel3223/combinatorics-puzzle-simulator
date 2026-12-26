/**
 * Constants of the MF8 Sunminx. Change them here only. docs/mf8-sunminx.md says where each number
 * comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'MF8 Sunminx',
  designer: 'Mr. Fok',
  maker: 'mf8',
  year: 2018,
  /** Face to opposite face; the maker's "11 cm dodecahedron". */
  sizeMm: 110,
} as const;

/** Model units per millimetre (inradius 1 = 55 mm). */
export const MM = 1 / 55;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Every turning layer is a ball centred on its face axis, CUT_DISTANCE inradii from the centre. The
 * grooves it draws on the neighbouring faces are therefore gently curved arcs, which the photos show
 * (planar cuts do not fit). Fitted on five video frames: 2.53-2.73, median 2.65
 * (tools/sunminx/fit_curve.py).
 */
export const CUT_DISTANCE = 2.65;
/**
 * How close that arc comes to the centre of the neighbouring face, in face inradii. A 3D camera fit
 * to the frames gives 0.502 (tools/sunminx/fit_depth.py). 0.51 is used because there the 36° cut of a
 * neighbouring face stays within 0.8 mm of an ordinary groove all along the edge strip, so the two
 * share one groove, as on the real puzzle.
 */
export const CUT_DEPTH = 0.51;

/**
 * A sticker piece must reach this far (model units) on both sides of a layer's ball to block its turn.
 * Over thousands of reachable poses the depths are either at most 0.020 (a piece cut along one of two
 * arcs that share a groove, meeting the other) or at least 0.05 (a real block).
 */
export const STRADDLE_TOL = 0.035;

/**
 * The standard twelve-colour scheme, by face index (src/megaminx/geometry.ts FACES). Its arrangement
 * matches the solved Sunminx in the frames: the five neighbours of white, and those of red and orange
 * that show (docs/mf8-sunminx.md).
 */
export const FACE_COLORS: readonly string[] = [
  '#f4f4f1', // U   white
  '#12893f', // F   green
  '#d3261b', // R   red
  '#1a3aa8', // BR  blue
  '#f2b50c', // BL  yellow
  '#9a68b4', // L   purple
  '#8b9096', // D   gray
  '#f4e3ae', // DR  cream
  '#ec7fb0', // DBR pink
  '#55b53c', // B   light green
  '#ff7d1a', // DBL orange
  '#4aa3e6', // DL  light blue
];

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts, on the outer faces and inside. */
  bevelCutMm: 0.55,
  bevelInnerMm: 0.2,
  /**
   * Rounding of the dodecahedron's own edges: the flat stops about 1.7 mm in, so with the inset the
   * stickers stop 2.1 mm from the edge (the layover's rim).
   */
  bevelEdgeMm: 2.8,
  /** Black between the flat of a plastic face and its sticker, the same on every side. */
  stickerInsetMm: 0.4,
  stickerCornerMm: 0.7,
  stickerLiftMm: 0.06,
} as const;

export const SCRAMBLE = {
  moves: 150,
  /** A turn is only kept if this many faces can still turn after it, as a person would avoid seizing up. */
  minFreeFaces: 5,
} as const;

export const TIMING = {
  /** A 72° turn; other angles scale from it. */
  turnMs: 340,
  scrambleMoveMs: 55,
} as const;
