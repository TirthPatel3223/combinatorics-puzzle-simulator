/**
 * Constants of the MF8 Void Master Pentultimate. Change them here only.
 * docs/mf8-void-master-pentultimate.md says where each number comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 */

export { FACE_COLORS } from '../sunminx/config';

export const PUZZLE_INFO = {
  name: 'MF8 Void Master Pentultimate',
  designer: 'Mr. Fok',
  maker: 'mf8',
  year: 2014,
  sizeMm: 'about 90',
} as const;

/** Model units per millimetre (inradius 1 = 45 mm: the box says "9CM"). */
export const MM = 1 / 45;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/**
 * Depth of the cuts: the two planes n·x = ±CUT on each of the six axes, with 1 the face. Each axis then
 * has three layers: two face layers and a middle layer 2·CUT thick.
 *
 * Fitted to photos (tools/voidmasterpent/rectify.py, a homography of one face plus this depth against the
 * face's grooves): 0.1056 on the store's solid black photo (mean distance 1.0 px, 99% of the model's
 * lines within 3 px), 0.106 on the store's void photo, 0.118 on the museum's 350 px stickered photo; a
 * perspective camera over four faces of the void photo gives 0.108 (fit.py). 1 - 2/√5 = 0.1056 is the
 * depth at which a cut line stands exactly one face inradius from the face's centre.
 */
export const CUT = 1 - 2 / Math.sqrt(5);

/**
 * The hollow: every piece ends at this sphere. It only has to hold every cell that never reaches the
 * surface (all within 0.58 of the centre). The photos show a see-through hollow but not its size, so
 * this is a guess.
 */
export const HOLLOW = 0.62;

/**
 * The hole through every centre piece: a pentagonal funnel whose half-width (inradius) at height t along
 * the face's axis is HOLE·t, so its walls point at the puzzle's centre. Measured on the store's void
 * photo: about 0.25 at the surface (the centre piece itself is 0.38).
 */
export const HOLE = 0.25;
/** The counterbore at the mouth of the hole (the step a cap's collar sits in). */
export const SEAT = { inradius: 0.3, depthMm: 2.4 } as const;
/** How far the centre frame's top lies below the face: the thickness of a cap. */
export const CAP_MM = 1.2;

/**
 * Ring grooves in the hollow's wall, about each of the six axes: the band |n·x| near `at`, cut `depth`
 * into the wall. They stand for the tracks the real puzzle's inside shows (guessed places and sizes).
 */
export const GROOVE = { at: [CUT + 0.05, CUT + 0.12], halfWidth: 0.014, depth: 0.022 } as const;

export const LOOK = {
  bodyColor: '#131315',
  /** The plastic of the hollow's wall and of the funnels: unlit inside, so darker and duller. */
  innerColor: '#2e2e34',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts: on the outer faces, and on the cut faces inside. */
  bevelOuterMm: 0.3,
  bevelInnerMm: 0.12,
  /** Black from a cut line to the sticker. */
  stickerMarginMm: 0.75,
  /** How far in from the dodecahedron's own edges the flat of a face stops (the edges are rounded). */
  edgeRoundMm: 0.8,
  stickerRadiusMm: 0.9,
  /** Small stickers (the corners' tips and the edges' triangles) take a tighter corner. */
  smallRadiusMm: 0.5,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 320,
  /** Scramble: how many turns (tools/voidmasterpent/mixing.gen.ts), and how fast each plays. */
  scrambleMoves: 80,
  scrambleMoveMs: 45,
} as const;
