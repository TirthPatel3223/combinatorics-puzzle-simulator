/**
 * Dimensions, cut depth, sticker margins and palette of the MF8 & Vergo Pentagram (designed by Eric Vergo,
 * 2010; mass-produced by MF8 from 2014). Change constants here only; docs/mf8-vergo-pentagram.md says where
 * each number comes from.
 *
 * Model units: the distance from the puzzle's centre to a face is 1.
 */

const PHI = (1 + Math.sqrt(5)) / 2;

/** Edge length in millimetres of MF8's 9 cm series (Eric Vergo's own print has 36 mm). The maker states no edge: a guess. */
export const EDGE_MM = 40;
/** Millimetres to model units: the inradius of a dodecahedron is phi^2 / (2 sqrt(3 - phi)) edges. */
export const MM = (2 * Math.sqrt(3 - PHI)) / (PHI * PHI * EDGE_MM);
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/** Distance from the centre to a corner. */
export const CIRCUMRADIUS = Math.sqrt(3) * Math.tan(Math.PI / 5);
/**
 * Every corner has one flat cut across its axis, this far from the centre: phi/3 of the way to the corner. At
 * exactly this depth every cut runs through middles of edges, which gives the pentagram on each face, the
 * piece counts of the museum's piece signature, and no pieces on the edges. Five photos fitted one by one
 * (tools/pentagram/fit.py) give 0.997 to 0.998 of it, 0.1 mm away.
 */
export const CUT_DEPTH = (CIRCUMRADIUS * PHI) / 3;

/** Radius of the ball inside: the cuts leave everything this close to the centre alone. */
export const CORE_RADIUS = CUT_DEPTH - 0.6 * MM;

export const PUZZLE_INFO = {
  name: 'MF8 & Vergo Pentagram',
  short: 'Pentagram',
  designer: 'Eric Vergo',
  maker: 'MF8',
  year: 2014,
} as const;

/**
 * The 12 colours of MF8's sticker set, by face index (FACES in src/megaminx/geometry.ts), stuck on as on the
 * black puzzle in PuzzleMad's review.
 */
export const FACE_COLORS: readonly string[] = [
  '#f3f3f1', // U   white
  '#0fae6c', // F   green
  '#e3101f', // R   red
  '#0f57e0', // BR  blue
  '#f8cb0a', // BL  yellow
  '#7a2cab', // L   purple
  '#84908f', // D   grey
  '#f3dc9d', // DR  cream
  '#ec72b8', // DBR pink
  '#7cc213', // B   light green
  '#fb7a14', // DBL orange
  '#55bdf2', // DL  light blue
];

/** A piece crosses a cut if it reaches further than this past both sides of it. */
export const STRADDLE_TOL = 1e-6;
/** Two stops closer than this (radians) are the same stop. */
export const ALIGN_TOL = 1e-6;
/** How far a piece may stick out of the dodecahedron before the puzzle counts as out of shape. */
export const BODY_TOL = 1e-6;

export const LOOK = {
  bodyColor: '#141517',
  /** Space between neighbouring pieces. */
  gapMm: 0.24,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.45,
  bevelInnerMm: 0.12,
  /** Black from a cut line to the sticker; the photos give 0.8 to 0.95 mm on a 36 mm edge, so about 0.9 to 1 mm here. */
  stickerMarginMm: 0.92,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.6,
  stickerRadiusMm: 0.5,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  /** A 120° turn; smaller angles are quicker. */
  turnMs: 360,
  scrambleMoveMs: 70,
  blockMs: 420,
} as const;
