/**
 * Constants of the Gigaminx. Change them here only. docs/gigaminx.md says where each number comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'Gigaminx',
  sizeMm: 'about 95',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1 → edge 0.8982). */
export const EDGE = 0.8981;
/** Millimetres per model unit: one inradius is about 47 mm on a 95 mm Gigaminx. */
export const MM = 1 / 47;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/**
 * Depths of the two cuts parallel to every face: the planes n_f·x = CUT_OUTER and n_f·x = CUT_INNER,
 * with 1 the face itself. Along each face's axis they make five slabs: the face's layer (beyond
 * CUT_OUTER), its second layer, the middle (|n·x| < CUT_INNER), and the second and outer layers of the
 * opposite face.
 *
 * On a face, a neighbour's cut at depth c draws a line (1 - c)/sin(63.43°) in from their shared edge. So
 * CUT_OUTER sets the width of the rim row (corners, wings, middle edges), CUT_INNER the second row
 * (X- and T-centres), and what is left is the centre pentagon.
 *
 * Both fitted to face-on photos of three real Gigaminxes (tools/gigaminx/fit.py: the app's own 31 sticker
 * outlines under a fitted homography against the face's sticker mask, over a grid of both depths, every
 * pair starting from the same registration). Dice peaks at (0.82, 0.630) on a Cube4U, at (0.82, 0.635) and
 * (0.83, 0.640) on two photos of another black-body Gigaminx; (0.82, 0.635) is the pooled peak and gives
 * all of them, and a stickerless YuXin checked against its grooves, at least 0.85 (D 0.878, E 0.853,
 * F 0.876, A 0.860). docs/gigaminx.md has
 * the grids.
 *
 * CUT_INNER can't go below 1/φ = 0.6180: there the inner cuts of the two faces beside an edge meet on
 * its midpoint, and any deeper they cross inside the face and 30 more pieces appear
 * (tests/gigaminx/engine.test.ts). The photos' middle edges are triangles with their tips at the edge;
 * at 0.635 the tip is cut off by a flat about 2 mm wide that lies under the black border. Exactly 1/φ
 * scores about 0.03 lower.
 */
export const CUT_OUTER = 0.82;
export const CUT_INNER = 0.635;

/**
 * Colours of the standard 12-colour scheme, by face index (see geometry.ts FACES). Opposite pairs: white
 * and gray, green and lime, red and orange, blue and light blue, yellow and pale yellow, purple and
 * pink. Around white, clockwise seen from outside: red, green, purple, yellow, blue.
 */
export const FACE_COLORS: readonly string[] = [
  '#f4f4f1', // U   white
  '#10a64e', // F   green
  '#d51c2f', // R   red
  '#1c5fd0', // BR  blue
  '#ffd21f', // BL  yellow
  '#7b3fb8', // L   purple
  '#8d9096', // D   gray
  '#fff3a0', // DR  pale yellow
  '#ec6fb0', // DBR pink
  '#9be34a', // B   lime
  '#ff7417', // DBL orange
  '#5cc8f0', // DL  light blue
];

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.3,
  bevelInnerMm: 0.12,
  /** Black from a cut line to the sticker. */
  stickerMarginMm: 0.7,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.8,
  stickerRadiusMm: 0.3,
  /** Small stickers (corners, wings, X-centres) take a tighter corner. */
  smallRadiusMm: 0.25,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 300,
  /** Scramble: lines of 10 random face and slice turns (on the plateau by 10-12, tools/gigaminx/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 12,
  scrambleMoveMs: 30,
} as const;
