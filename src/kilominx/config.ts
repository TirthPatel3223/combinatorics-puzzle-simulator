/**
 * Constants of the Kilominx. Change them here only. docs/kilominx.md says where each number comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'Kilominx',
  /** Edge length of the ShengShou Kilominx, as its retailers list it. */
  sizeMm: 'about 32',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1). */
export const EDGE = 0.89806;
/** Model units per millimetre: a 32 mm edge puts the inscribed radius at 35.6 mm. */
export const MM = 1 / 35.6;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/**
 * Half-angle of the cut cones, atan of the golden ratio (58.28°). Every cut is a cone about a face axis
 * with its apex at the centre; the layer of a face is what lies inside its cone. At this angle the two
 * cones at the ends of an edge touch along the ray to its middle, so the two corners of an edge meet
 * there and nothing of the edge piece shows at that point.
 *
 * Fitted to photos of a ShengShou Kilominx (tools/kilominx/fit.py). A free cone, a free sphere and this
 * cone score the same (cost 187-189 on the two fit photos) and a flat cut, as on a Megaminx, is clearly
 * worse (426). This one has no free number and matches two held-out photos at Dice 0.98.
 */
export const CUT_ANGLE = Math.atan((1 + Math.sqrt(5)) / 2);

/**
 * The hidden web of the edge pieces: between these two distances from the centre every cone is drawn in
 * by WEB_ANGLE, which leaves a thin bridge of the edge piece between its two arms. A step in a cut that
 * is the same all round its axis, so no turn can collide.
 */
export const WEB = { from: 0.76, to: 0.88, angle: (2.2 * Math.PI) / 180 } as const;

/** Radius of the mechanism's core, under the pieces. */
export const CORE_RADIUS = 0.6;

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

/**
 * A sticker's border: along a cut it is half the gap, the bevel and the flat border (1.2 mm, as fitted);
 * along the dodecahedron's own edges it is the rounded part and the same flat border (measured from the middle of the rounding it looks as wide as along a cut).
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.35,
  bevelInnerMm: 0.15,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.7,
  /** Flat black plastic left around a sticker, the same on every side. */
  borderMm: 0.7,
  stickerRadiusMm: 0.6,
  stickerLiftMm: 0.06,
  /** How far the edge and centre pieces sit below the faces. */
  recessMm: 2.2,
} as const;

/** The centre piece's cap: a rounded pentagon set like the face, and the nubs on the arms round it. */
export const CAP = {
  /** Its inradius and corner radius (model units) and how far below the face its top is. */
  inradius: 0.083,
  corner: 0.03,
  depthMm: 0.4,
  /** The teardrop nub on each arm: from and to (distance from the face's middle) and half-width. */
  nubFrom: 0.15,
  nubTo: 0.215,
  nubRadius: 0.022,
  nubDepthMm: 0.9,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Scramble: lines of 10 random face turns (tools/kilominx/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 5,
  scrambleMoveMs: 55,
} as const;
