/**
 * Constants of the MF8 Void Pentultimate (TheCubicle: "mf8 Void Megaminx Pentultimate"). Change them here
 * only. docs/mf8-void-megaminx-pentultimate.md says where each number comes from.
 *
 * Model units: the dodecahedron's inscribed sphere has radius 1, so a face plane is n·x = 1.
 *
 * The six cuts pass through the centre, so nothing about them is a free parameter. The numbers below were
 * fitted on photos through fitted perspective cameras (tools/voidpent/fit/).
 */

import { FACE_COLORS as MF8_COLORS } from '../sunminx/config';

export const PUZZLE_INFO = {
  name: 'MF8 Void Megaminx Pentultimate',
  designer: 'Mr. Fok',
  maker: 'mf8',
  year: 2016,
  /** Face to opposite face (mf8's "9 cm dodecahedron" box). */
  sizeMm: 90,
} as const;

/** Model units per millimetre (inradius 1 = 45 mm). */
export const MM = 1 / 45;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.2;

/** The hollow. Every value is in model units; a face's own inradius is 0.618. */
export const SHAPE = {
  /** Inradius of the pentagonal hole at the face; its corners point at the middles of the face's edges. */
  hole: 0.338,
  /** The hole's five walls slope inwards: radius lost per unit of depth (28 degrees from the face's axis). */
  wallSlope: 0.53,
  /** Radius of the spherical hollow that every piece ends at. */
  cavity: 0.8,
} as const;

/** The round stickers mf8's own stickering puts in the middle of every hole wall. */
export const DOT = { radius: 0.105, depth: 0.118 } as const;

/**
 * The twelve mf8 colours, by face index (src/megaminx/geometry.ts FACES). mf8's shop photos of this puzzle
 * show the same arrangement as the Sunminx: the ring order round white and green, and the wall dots of two
 * faces, agree with it.
 */
export const FACE_COLORS = MF8_COLORS;

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the plastic along the cuts, on the faces and inside. */
  bevelCutMm: 0.25,
  bevelInnerMm: 0.12,
  /** The dodecahedron's own edges: the flat of a face stops this far in. */
  edgeRoundMm: 1,
  /** Chamfer round the mouth of a hole. */
  holeBevelMm: 0.25,
  /** Black between the flat of a plastic face and its sticker, the same on every side. */
  stickerInsetMm: 0.36,
  stickerCornerMm: 0.6,
  stickerLiftMm: 0.06,
} as const;

export const SCRAMBLE = {
  /** Random face turns: every mixing measure is flat from about here (tools/voidpent/mixing.gen.ts). */
  moves: 30,
} as const;

export const TIMING = {
  /** A 72 degree turn; other angles scale from it. */
  turnMs: 380,
  scrambleMoveMs: 110,
} as const;
