/**
 * Constants of the Petaminx. Change them here only. docs/petaminx.md says where each number comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'Petaminx',
  sizeMm: 'about 137',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1 → edge 0.8982). */
export const EDGE = 0.8981;
/** Millimetres per model unit: one inradius is about 68.5 mm on a Petaminx 137 mm from face to face. */
export const MM = 1 / 68.5;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/** The depths of the four cuts, outermost first. */
export type Cuts = readonly [number, number, number, number];

/**
 * Depths of the four cuts parallel to every face: the planes n_f·x = CUTS[i], with 1 the face itself.
 * Along each face's axis they make nine slabs: the face's layer (beyond CUTS[0]), its second, third and
 * fourth layers, the middle (|n·x| < CUTS[3]), and the four layers of the opposite face.
 *
 * On a face, a neighbour's cut at depth c draws a line (1 - c)/sin(116.57°) in from their shared edge, so
 * the four depths set the widths of the four rows, and what is left is the centre pentagon.
 *
 * Measured on two face-on photos of a YuXin Petaminx (tools/petaminx/fitlines.py: the face is flattened
 * onto the pentagon from its colour boundary, and the grooves' offsets from each edge are read). One
 * gives (0.855, 0.7815, 0.709, 0.636), the other (0.860, 0.786, 0.712, 0.638); this is their mean.
 * docs/petaminx.md has the numbers, and why the ShengShou's wider rows were not used.
 *
 * CUTS[3] can't go below 1/φ = 0.6180: there the fourth cuts of the two faces beside an edge meet on its
 * midpoint, and any deeper they cross inside the face and 30 more pieces appear
 * (tests/petaminx/engine.test.ts).
 */
export const CUTS: Cuts = [0.857, 0.784, 0.711, 0.637];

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
  gapMm: 0.2,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.16,
  bevelInnerMm: 0.08,
  /** Black from a cut line to the sticker. */
  stickerMarginMm: 0.48,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.25,
  stickerRadiusMm: 0.25,
  /** The middle edge's narrow sticker takes a tighter corner, so the radius doesn't swallow it. */
  smallRadiusMm: 0.2,
  stickerLiftMm: 0.05,
} as const;

export const TIMING = {
  turnMs: 300,
  /** Scramble: lines of 10 random face and slice turns (on the plateau from 24, tools/petaminx/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 30,
  scrambleMoveMs: 20,
} as const;
