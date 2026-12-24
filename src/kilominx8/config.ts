/**
 * Constants of the 8×8 Kilominx. Change them here only. docs/kilominx-8x8.md says where each number comes
 * from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: '8×8 Kilominx',
  /** Across two opposite faces, from the 60 mm edge ShengShou states. */
  sizeMm: 'about 134',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1). */
export const EDGE = 0.89806;
/** Model units per millimetre: the edge is 60 mm, which puts the inscribed radius at 66.8 mm. */
export const MM = EDGE / 60;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/**
 * The three outer cuts of a face: the planes n·x = PLANES[i], outermost first. Fitted to face-on photos of
 * the stickerless ShengShou, whose colours show the exact outline of a face and whose grooves are thin
 * (tools/kilominx8/fit.py): (0.8514, 0.7490, 0.6471) from two photos together and (0.8535, 0.7509, 0.6488)
 * from the sharper one alone. The Petaminx's fit is nearly the same but for a thinner outer layer.
 */
export const PLANES = [0.853, 0.75, 0.648] as const;

/**
 * The innermost cut of a face: a cone about its axis with its apex at the centre. On the real puzzle it is
 * the Kilominx's own cut, half-angle atan of the golden ratio (58.28°), at which the cones of the two faces
 * at the ends of an edge touch along the ray to its middle; a free angle fits the photos at 58.26°. The model
 * draws it in by NECK, half a millimetre, so that the black tip over an edge is one piece with a thin neck
 * and not two halves that only touch.
 */
export const NECK = (0.4 * Math.PI) / 180;
export const CUT_ANGLE = Math.atan((1 + Math.sqrt(5)) / 2) - NECK;

/** The layers of a face that turn: the outer one, two between flat cuts, and the one inside the cone. */
export const LAYERS = PLANES.length + 1;

/** Radius of the dark core under the pieces (a sphere: no turn can carry a piece into it). */
export const CORE_RADIUS = PLANES[0] - 0.006;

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
 * A sticker's border: along a cut it is half the gap, the bevel and the flat border (0.9 mm, as fitted on
 * the black version); along the dodecahedron's own edges it is the rounded part and the same flat border.
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.24,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.2,
  bevelInnerMm: 0.1,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 1.2,
  /** Flat black plastic left around a sticker, the same on every side. */
  borderMm: 0.58,
  /** The cap's sticker is smaller than its face, on the real puzzle too. */
  capBorderMm: 1.3,
  stickerRadiusMm: 1.3,
  /** The innermost column narrows towards an edge: a tighter corner lets its stickers reach the edge. */
  smallRadiusMm: 0.35,
  stickerLiftMm: 0.05,
  /** How far the black pieces of the star (tips and arms) sit below the faces. */
  recessMm: 1,
} as const;

export const TIMING = {
  turnMs: 300,
  /** Scramble: lines of 10 random face and slice turns (tools/kilominx8/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 24,
  scrambleMoveMs: 24,
} as const;
