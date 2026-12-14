/**
 * Galaxy Puzzle Hexastar Prism (Wei-Chen Guo, 2025). Geometry fitted to photos, see docs/hexastar-prism.md.
 * Units: the hexagon's circumradius (= its side length) is 1, which is 75 mm on the real puzzle
 * (130 mm across flats).
 */
export const SIDE_MM = 75;
export const MM = 1 / SIDE_MM;

/** Prism height in side lengths: fitted 1.50 (about 113 mm). */
export const HEIGHT = 1.5;
export const Z_HALF = HEIGHT / 2;
export const APOTHEM = Math.sqrt(3) / 2;

/** Tilt of every half's normal above the horizontal (fitted 30 degrees, side faces and top face agree). */
export const TILT_DEG = 30;

/**
 * Half planes: 12 normals tilted 30 degrees above or below the horizontal, pointing at the six side-face
 * centres. The plane is only 0.07 from the centre (a thin central slab), so one half is a little bigger,
 * as in the manufacturer's assembly guide ("a big half and a small half").
 */
export const CUT_B = 0.07;
/** Horizontal layer planes z = +-LAYER_Z (fitted 0.301). */
export const LAYER_Z = 0.3;

/**
 * Stored cuts: short horizontal seams at z = +-STORED_Z that only cut the pieces in the central arm of each
 * side face (|x| < STORED_ARM along the face). The photos show them there and nowhere else; the forum
 * calls them "stored cuts". They separate pieces but are not turning planes.
 */
export const STORED_Z = 0.43;
export const STORED_ARM = 0.28;

/**
 * The shell is hollow: the real puzzle has a void core with a spherical rail. Only the part of a piece
 * outside this radius counts when a cut is checked for pieces straddling it.
 */
export const CORE_RADIUS = 0.75;

/**
 * Surface atoms whose largest sticker is smaller than this are cutting slivers (near-concurrent seams),
 * not plastic. The smallest real sticker measured in the photos is about 0.010 of a side face (1 x 1.5).
 */
export const SLIVER_MAX_STICKER_AREA = 0.0075;

/** Straddle tolerance (about 0.4 mm). */
export const STRADDLE_TOL = 0.006;

export type AxisKind = 'layer' | 'half';

/** Outer faces in sticker-colour order: top, bottom, then the six sides from azimuth 30 degrees on. */
export const OUTER_FACES = ['top', 'bottom', 's30', 's90', 's150', 's210', 's270', 's330'] as const;
export type OuterFace = (typeof OUTER_FACES)[number];

/**
 * Sticker colours. Top white with the Galaxy Puzzle logo and the three sides that face the camera in the
 * CubeIn photo (purple, green, red at 210, 270, 330 degrees) are read from the photos; the rest follow
 * the other photos in the manufacturer's set (orange, pink, blue, yellow).
 */
export const FACE_COLORS: Record<OuterFace, number> = {
  top: 0xf4f4f1,
  bottom: 0xf5d616,
  s30: 0xe86aa6,
  s90: 0x1565c0,
  s150: 0xf56a12,
  s210: 0x8d7bd0,
  s270: 0x0b9e4b,
  s330: 0xd82820,
};

export const LOOK = {
  bodyColor: 0x131418,
  gapMm: 0.45,
  bevelOuterMm: 0.6,
  bevelCutMm: 0.25,
  stickerLiftMm: 0.14,
  stickerFlatOuterMm: 0.9,
  stickerFlatCutMm: 0.55,
  stickerCornerMm: 0.5,
} as const;

export const TIMING = {
  moveMs: 380,
  fastMoveMs: 200,
  scrambleMoveMs: 150,
} as const;

export const SCRAMBLE_DEFAULT_SEED = 20261214;
