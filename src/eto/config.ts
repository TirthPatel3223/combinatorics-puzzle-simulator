import type { Vec3 } from '../puzzle/vec';

/**
 * Eitan Cher's Edge Turning Octahedron as made by LanLan. The octahedron is |x| + |y| + |z| <= 1 with x = R, y = U,
 * z = F, so its corners are U D F B R L and its faces UFR, UFL ... `pieces.ts` scales it for the screen.
 */

/**
 * The twelve cuts are the planes +-x+-y = CUT (and the same for y, z and z, x). At exactly 1/2 every cut passes through the
 * middles of four neighbouring edges, which is why all grooves meet there on the real puzzle. Free fits to
 * photos: see docs/lanlan-edge-turning-octahedron.md.
 */
export const CUT = 0.5;

/** Edge of the octahedron (museum: 68 mm), and millimetres per unit (the distance of a corner). */
export const EDGE_MM = 68;
export const UNIT_MM = EDGE_MM / Math.SQRT2;

/** Distance from the centre to a corner in model units (a [-1, 1] cube has 1.73). */
export const VIEW_RADIUS = 1.73;

/** A piece lies across a cut when it crosses it by more than this (model units; aligned cuts give 1e-12). */
export const STRADDLE_TOL = 1e-5;
/** Pieces that lie across a cut still pass if they never sink deeper than this into another piece. */
export const OVERLAP_MM = 0.3;
/** Step of that check along the turn. */
export const SWEEP_STEP_DEG = 2;

/** Physical look in millimetres. */
export const LOOK = {
  bodyColor: 0x141416,
  gapMm: 0.3,
  bevelOuterMm: 0.7,
  bevelCutMm: 0.45,
  stickerLiftMm: 0.12,
} as const;

/**
 * Border round a sticker, the same on all its sides, and the radius of its corners, in millimetres. The real
 * ones differ by kind of piece; fitted on two photos by tools/eto/fitlook.py.
 */
export const STICKER = {
  corner: { borderMm: 1.4, cornerMm: 0.45 },
  wing: { borderMm: 1.7, cornerMm: 0.45 },
  flat: { borderMm: 1.2, cornerMm: 0.4 },
  centre: { borderMm: 2.15, cornerMm: 0.6 },
} as const;

export const TIMING = {
  moveMs: 340,
  fastMoveMs: 190,
  scrambleMoveMs: 80,
} as const;

export interface EtoFace {
  /** UFR, UFL ... by the direction the face points in. */
  readonly key: string;
  readonly n: Vec3;
  readonly color: number;
}
/**
 * Clockwise round U: purple, white, green, red; below them orange, blue, grey, yellow. White (Eitan's
 * logo) is opposite yellow (LanLan's logo). Read off photos of three different copies.
 */
export const FACES: readonly EtoFace[] = [
  { key: 'UFR', n: [1, 1, 1], color: 0xf5f5f2 },
  { key: 'UFL', n: [-1, 1, 1], color: 0x11a94f },
  { key: 'UBL', n: [-1, 1, -1], color: 0xd9141e },
  { key: 'UBR', n: [1, 1, -1], color: 0x8420b4 },
  { key: 'DFR', n: [1, -1, 1], color: 0x1557d6 },
  { key: 'DFL', n: [-1, -1, 1], color: 0x8b8f96 },
  { key: 'DBL', n: [-1, -1, -1], color: 0xffdc14 },
  { key: 'DBR', n: [1, -1, -1], color: 0xf57a14 },
];

const LETTER: Record<string, Vec3> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
export const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;
export function directionOf(name: string): Vec3 {
  let v: Vec3 = [0, 0, 0];
  for (const c of name) v = [v[0] + LETTER[c][0], v[1] + LETTER[c][1], v[2] + LETTER[c][2]];
  return v;
}
