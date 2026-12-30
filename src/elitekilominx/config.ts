/**
 * Constants of the Elite Kilominx. Change them here only. docs/elite-kilominx.md says where each number
 * comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'Elite Kilominx',
  /** Across two opposite faces. No measurement was found: a guess (docs/elite-kilominx.md). */
  sizeMm: 'about 100',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1). */
export const EDGE = 0.89806;
/** Model units per millimetre: 100 mm across puts the inscribed radius at 50 mm. */
export const MM = 1 / 50;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/**
 * The inner cut of a face: a cone about its axis with its apex at the centre, half-angle atan of the
 * golden ratio (58.28°). It is the Kilominx's own cut: at this angle the cones of the two faces at the
 * ends of an edge touch along the ray to its middle. Fitted to photos of a ShengShou Elite Kilominx
 * (tools/elitekilominx): a free angle comes out 58.5°-58.6°, and it has no free number here.
 */
export const CUT_ANGLE = Math.atan((1 + Math.sqrt(5)) / 2);

/**
 * The two outer cuts of a face, outermost first: the planes n·x = CUT_PLANES[i], flat as on a Teraminx (a
 * cone for either costs at least twice as much in tools/elitekilominx/fit.py). They are 8.2 and 15.7 mm
 * under the face. Fitted through a perspective camera (tools/elitekilominx/persp.py): two photos together
 * give 0.8361 and 0.6865, four give 0.8374 and 0.6885, and one flattened face (fit.py) 0.8344 and 0.6858.
 */
export const CUT_PLANES: readonly [number, number] = [0.836, 0.687];

/** Radius of the dark core under the pieces (a sphere: no turn can carry a piece into it). */
export const CORE_RADIUS = CUT_PLANES[0] - 0.006;

/**
 * Colours of the standard 12-colour scheme, by face index (see geometry.ts FACES). Opposite pairs: white
 * and gray, green and lime, red and orange, blue and light blue, yellow and pale yellow, purple and
 * pink. Around white, clockwise seen from outside: red, green, purple, yellow, blue, as on the photos.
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
 * A sticker's border: along a cut it is half the gap, the bevel and the flat border (1.1 mm, as
 * fitted); along the dodecahedron's own edges it is the rounded part and the same flat border (1.2 mm).
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.4,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.3,
  bevelInnerMm: 0.15,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.6,
  /** Flat black plastic left around a sticker, the same on every side. */
  borderMm: 0.6,
  stickerRadiusMm: 0.5,
  /** The midwing's narrow sticker takes a tighter corner, so the radius doesn't swallow it. */
  smallRadiusMm: 0.4,
  stickerLiftMm: 0.06,
  /** How far the black pieces (arms, cap) sit below the faces. */
  recessMm: 3,
} as const;

/** The knob in the middle of the star: a rounded pentagon set like the face. */
export const CAP = {
  /** Its inradius and corner radius (model units) and how far below the face its top is. */
  inradius: 0.066,
  corner: 0.014,
  depthMm: 1.5,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Scramble: lines of 10 random face and slice turns (tools/elitekilominx/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 10,
  scrambleMoveMs: 30,
} as const;
