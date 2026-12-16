/**
 * Constants of the LimCube 3x3 Dreidel (V1, designer Guan Yang, LimCube / FangShi, 2014, 68 mm).
 * docs/limcube-dreidel.md has the research, how every number below was fitted, and the layover.
 *
 * Model units: the cube is [-1, 1]^3 (x = R, y = U, z = F), so one unit is 34 mm.
 */

export const EDGE_MM = 68;
/** Millimetres to model units. */
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Slice depth: the 3x3 cuts are the planes x, y, z = +-S. Fitted on a rectified face of a 1500 px
 * photo (tools/dreidel/overlay1.py): the score has one sharp peak at 1/3 (0.92, against 0.84 at
 * 0.32 and 0.85 at 0.35), and the straight diagonals meet the edge midpoints exactly then.
 */
export const S = 1 / 3;

/**
 * Corner cuts: a cone per corner with its apex at the inner vertex (S, S, S) of the corner cubie and
 * the corner diagonal as axis. Its half-angle is arccos(1/sqrt 3) = 54.74 deg, the angle between the
 * axis and a cube edge, so the three edges of the cubie lie on the cone. Scored against the same
 * photo, apex position and half-angle both peak sharply at these values (0.92; neighbours <= 0.88).
 */
export const CONE_HALF_ANGLE = Math.acos(1 / Math.sqrt(3));

export const PUZZLE_INFO = {
  name: 'LimCube 3x3 Dreidel',
  designer: 'Guan Yang',
  maker: 'LimCube (FangShi)',
  year: 2014,
  edgeMm: EDGE_MM,
  pieces: 122,
  stickers: 174,
  stickersPerFace: 29,
} as const;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

/**
 * Colour scheme read from the sticker sheet and photos: white (light grey), yellow, green, blue, red
 * and pink in place of orange. White up, green front, red right (TheCubicle white-body photo).
 */
export const FACE_COLORS: Readonly<Record<FaceId, number>> = {
  U: 0xe6e9ee,
  D: 0xf3e600,
  F: 0x14c63a,
  B: 0x1368d8,
  R: 0xf01a12,
  L: 0xff3aa8,
};

export const LOOK = {
  plasticColor: 0x15171b,
  coreColor: 0x0a0b0d,
  /** Gap between neighbouring pieces. */
  gapMm: 0.34,
  /** Rounding of the cut edges. */
  bevelMm: 0.32,
  /**
   * Rounding of the outer cube edges. Fitted with the sticker margin on the layover (docs): the
   * real cube has chunky rounded edges, and 0.75 mm left the thin edge stickers too big.
   */
  outerEdgeBevelMm: 1.8,
  /** Inset of every sticker from the flat top of its piece, the same on every side (layover fit). */
  stickerInsetMm: 0.8,
  stickerCornerMm: 0.6,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  /** A quarter face turn or a 60 degree corner turn. */
  turnMs: 340,
  scrambleMoveMs: 150,
  blockMs: 420,
} as const;

/** How far inside a cell a sample point of another piece must lie to count as a collision. */
export const COLLISION_DEPTH = 0.012;
/** A sample is across a plane or cone only if it is further than this from it. */
export const STRADDLE_TOL = 1e-6;
