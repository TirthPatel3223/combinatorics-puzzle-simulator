/**
 * Constants of the Master Kilominx. Change them here only. docs/master-kilominx.md says where each number
 * comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export const PUZZLE_INFO = {
  name: 'Master Kilominx',
  /** Across two opposite faces, as measured on the MF8 puzzle (J. A. Storer's collection page). */
  sizeMm: 'about 86',
} as const;

/** Edge length of the dodecahedron in model units (inradius 1). */
export const EDGE = 0.89806;
/** Model units per millimetre: 86 mm across puts the inscribed radius at 43 mm. */
export const MM = 1 / 43;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/**
 * The inner cut of a face: a cone about its axis with its apex at the centre, half-angle atan of the
 * golden ratio (58.28°). It is the Kilominx's own cut: at this angle the cones of the two faces at the
 * ends of an edge touch along the ray to its middle. Fitted to photos of a ShengShou Master Kilominx
 * (tools/masterkilominx/persp.py): a free angle comes out 58.6°-58.9°, and it has no free number here.
 */
export const CUT_ANGLE = Math.atan((1 + Math.sqrt(5)) / 2);

/**
 * The outer cut of a face: the plane n·x = CUT_OUTER, flat as on a Gigaminx (a cone here would bend the
 * grooves towards the corners, which the photos do not). 0.775 is 9.7 mm under the face. Fitted through a
 * perspective camera to two photos together (tools/masterkilominx/persp.py, 0.7754); two more, of which
 * one is another shop's puzzle, give 0.771 and 0.772 alone.
 */
export const CUT_OUTER = 0.775;

/**
 * The hidden web of the tip pieces: between these two distances from the centre every cone is drawn in by
 * WEB_ANGLE, which leaves a thin bridge across the point where the two inner cuts of an edge touch. It
 * is under the recessed black pieces and above the flat cut, and the same all round each axis, so no
 * turn can collide.
 */
export const WEB = { from: 0.914, to: 0.942, angle: (2.2 * Math.PI) / 180 } as const;

/** Radius of the dark core under the pieces (a sphere: no turn can carry a piece into it). */
export const CORE_RADIUS = CUT_OUTER - 0.006;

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
 * A sticker's border: along a cut it is half the gap, the bevel and the flat border (1.25 mm, as
 * fitted); along the dodecahedron's own edges it is the rounded part and the same flat border (1.4 mm).
 */
export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.4,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.3,
  bevelInnerMm: 0.15,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.65,
  /** Flat black plastic left around a sticker, the same on every side. */
  borderMm: 0.75,
  stickerRadiusMm: 1.7,
  stickerLiftMm: 0.06,
  /** How far the black pieces (tip, arm, cap) sit below the faces. */
  recessMm: 2.2,
} as const;

/** The knob in the middle of the star: a rounded pentagon set like the face. */
export const CAP = {
  /** Its inradius and corner radius (model units) and how far below the face its top is. */
  inradius: 0.072,
  corner: 0.026,
  depthMm: 0.5,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Scramble: lines of 10 random face and slice turns (tools/masterkilominx/mixing.gen.ts), and how fast each plays. */
  scrambleLines: 7,
  scrambleMoveMs: 45,
} as const;
