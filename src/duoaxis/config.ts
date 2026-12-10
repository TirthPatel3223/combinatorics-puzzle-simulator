/**
 * MF8 Duo Axis Cube: constants.
 *
 * Model frame: x = R (+1, red), y = U (+1, white), z = F (+1, green); the cube is [-1, 1]^3.
 * See docs/duo-axis-cube.md for how every number here was measured.
 */

/** Cube faces (sticker colours). Mechanism faces have their own letters, see `geometry.ts`. */
export type ColorFace = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

export const COLOR_FACES: readonly ColorFace[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/** Standard scheme: white up, yellow down, green front, blue back, red right, orange left. */
export const FACE_COLORS: Readonly<Record<ColorFace, number>> = {
  U: 0xf5f5f2,
  D: 0xffd21f,
  F: 0x11a94f,
  B: 0x1557d6,
  R: 0xd0142c,
  L: 0xff6a13,
};

export const COLOR_NAMES: Readonly<Record<ColorFace, string>> = {
  U: 'white',
  D: 'yellow',
  F: 'green',
  B: 'blue',
  R: 'red',
  L: 'orange',
};

/** Real edge length: mf8's box says "62mm Hexahedron puzzle". */
export const EDGE_MM = 62;

/** Model units per millimetre. */
export const MM = 2 / EDGE_MM;

/** The 3×3×3 mechanism cuts sit at |q| = 1/3 along each mechanism axis. */
export const CUT_FACE = 1 / 3;

/** The extra "split" cuts (the thin layers of the underlying 3×3×5) sit at |q| = 2/3. */
export const CUT_SPLIT = 2 / 3;

/**
 * Which mechanism axes have split centres, i.e. thin layers that can turn on their own. The base of
 * the puzzle is a 3×3×5 (AJ Lu's design), so only the first axis has them. A solid centre blocks its
 * thin layer through the same "does a piece cross the cut" test as everything else, so setting a flag
 * here is all it would take to change that.
 */
export const SPLIT_CENTRES: readonly [boolean, boolean, boolean] = [true, false, false];

export const LOOK = {
  bodyColor: 0x17181c,
  coreColor: 0x121317,
  coreRadiusMm: 9.2,
  gapMm: 0.32,
  bevelOuterMm: 0.5,
  bevelCutMm: 0.3,
  /** Bare plastic around every sticker, the same on all sides, measured from the piece's own edge. */
  stickerMarginMm: 1.3,
  stickerLiftMm: 0.06,
  stickerCornerMm: 0.9,
} as const;

export const TIMING = {
  turnMs: 260,
  scrambleStepMs: 75,
  undoStepMs: 150,
} as const;
