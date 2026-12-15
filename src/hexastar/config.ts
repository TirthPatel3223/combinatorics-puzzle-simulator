/**
 * Galaxy Puzzle Hexastar Prism (Wei-Chen Guo, 2025). Geometry verified against photos and physical
 * mechanism (face-turning hexagonal dipyramid with stored cuts), see docs/hexastar-prism.md.
 *
 * Units: the hexagon's circumradius (= its side length) is 1, which is 75 mm on the real puzzle
 * (130 mm across flats, 150 mm corner-to-corner, 130 mm tall -> 130 x 130 x 150 mm).
 */
export const SIDE_MM = 75;
export const MM = 1 / SIDE_MM;

/** Apothem of the regular hexagon (distance from centre to each side face): sqrt(3)/2 (65 mm). */
export const APOTHEM = Math.sqrt(3) / 2;

/**
 * Prism height in side lengths: 2 * APOTHEM = sqrt(3) (~1.732, 130 mm).
 * All 8 outer faces (top, bottom and 6 sides) are tangent to the same inscribed sphere of radius
 * sqrt(3)/2, so a 104.48 deg turn brings an adjacent side face completely flush onto top or bottom.
 */
export const HEIGHT = Math.sqrt(3);
export const Z_HALF = HEIGHT / 2;

/**
 * Exact tilt of the 12 dipyramid face normals above/below horizontal: atan(1/2) (~26.565 deg).
 * At tan(tilt) = 1/2, every axis makes the exact same angle arccos(3/5) = 53.13 deg with all three
 * of its neighbouring axes (both adjacent upper/lower faces and the opposite-tilt face at the same
 * azimuth), and every side face carries a regular 60-degree hexagram congruent to the end faces.
 */
export const TILT_RAD = Math.atan(0.5);
export const TILT_DEG = (TILT_RAD * 180) / Math.PI;

/**
 * Tilt of the 12 stored-cut planes above/below horizontal: atan(2) = 90 deg - atan(1/2) (~63.435 deg).
 * These are the exact images of the 12 primary cut planes under a single 104.48 deg turn; on each
 * side face they produce the two horizontal stored-cut bands at z = +-0.3548 and z = +-0.5113
 * without cutting any of the 12 solid corner pieces.
 */
export const STORED_TILT_RAD = Math.atan(2);

/**
 * Half planes: 12 normals tilted +-atan(1/2) toward the 6 side-face centres, at signed distance
 * CUT_B = 0.07 from the origin. Each antipodal pair (B_k, B_opp) brackets a thin middle slice
 * M_k (-CUT_B < n . x < +CUT_B) of thickness 2 * CUT_B = 0.14 (~10.5 mm).
 */
export const CUT_B = 0.07;

/**
 * The shell is hollow: the real puzzle has a void core with a spherical rail. Only the part of a
 * piece outside this radius counts when a cut is checked for pieces straddling it.
 */
export const CORE_RADIUS = 0.75;

/**
 * Surface atoms whose largest sticker is smaller than this are numerical slivers, not plastic.
 * The smallest real sticker (tiny edge triangles) has area ~0.014.
 */
export const SLIVER_MAX_STICKER_AREA = 0.005;

/** Straddle tolerance for exact plane-alignment checks (about 0.01 mm; aligned cuts are ~1e-12). */
export const STRADDLE_TOL = 1e-4;

export type AxisKind = 'half' | 'slice';

/** Outer faces in sticker-colour order: top, bottom, then the six sides from azimuth 30 degrees on. */
export const OUTER_FACES = ['top', 'bottom', 's30', 's90', 's150', 's210', 's270', 's330'] as const;
export type OuterFace = (typeof OUTER_FACES)[number];

/**
 * Sticker colours matching the CubeIn and assembly-guide photos (top white with Galaxy logo, bottom
 * yellow; CCW around top: s210 purple -> s270 green -> s330 red -> s30 blue -> s90 pink -> s150 orange).
 */
export const FACE_COLORS: Record<OuterFace, number> = {
  top: 0xf4f4f1,
  bottom: 0xf5d616,
  s30: 0x1565c0,
  s90: 0xe86aa6,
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
  scrambleMoveMs: 65,
} as const;

export const SCRAMBLE_DEFAULT_SEED = 20261214;
