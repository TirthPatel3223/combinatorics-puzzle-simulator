/**
 * Constants of the Teraminx. Change them here only. docs/teraminx.md says where each number comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'Teraminx',
  sizeMm: 'about 120',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1 → edge 0.8982). */
export const EDGE = 0.8981;
/** Millimetres per model unit: one inradius is about 60 mm on a 120 mm Teraminx. */
export const MM = 1 / 60;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/** The depths of the three cuts, outermost first. */
export type Cuts = readonly [number, number, number];

/**
 * Depths of the three cuts parallel to every face: the planes n_f·x = CUTS[i], with 1 the face itself.
 * Along each face's axis they make seven slabs: the face's layer (beyond CUTS[0]), its second and third
 * layers, the middle (|n·x| < CUTS[2]), and the third, second and outer layers of the opposite face.
 *
 * On a face, a neighbour's cut at depth c draws a line (1 - c)/sin(63.43°) in from their shared edge, so
 * the three depths set the widths of the three rows, and what is left is the centre pentagon.
 *
 * Fitted to face-on photos of real Teraminxes (tools/teraminx/fit.py: the app's own 61 sticker outlines
 * under a fitted homography against the face's sticker mask). Searched one face at a time, a black-body
 * ShengShou, a white-body ShengShou and an MF8 all land within one 0.006 step of each other;
 * (0.874, 0.751, 0.625) is the best triple shared by all of them. docs/teraminx.md has the table.
 *
 * CUTS[2] can't go below 1/φ = 0.6180: there the third cuts of the two faces beside an edge meet on its
 * midpoint, and any deeper they cross inside the face and 30 more pieces appear
 * (tests/teraminx/engine.test.ts). The middle edge's sticker is a thin triangle with its tip at the edge.
 */
export const CUTS: Cuts = [0.874, 0.751, 0.625];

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
  stickerMarginMm: 1.05,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.25,
  stickerRadiusMm: 1.5,
  /** The middle edge's thin triangle takes a tighter corner, so the radius doesn't swallow it. */
  smallRadiusMm: 0.5,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 300,
  /** Scramble: lines of 10 random face and slice turns (on the plateau from 16, tools/teraminx/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 20,
  scrambleMoveMs: 25,
} as const;
