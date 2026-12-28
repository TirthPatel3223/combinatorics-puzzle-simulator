export type FaceId = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';

export const ALL_FACES: readonly FaceId[] = ['U', 'D', 'F', 'B', 'L', 'R'];

export const SQRT2 = Math.SQRT2;
export const SQRT3 = Math.sqrt(3);

/**
 * Exact WitEden & Oskar 45° Mixup cut constant (`sqrt(2) - 1`).
 * Used for both Oskar series and Edge-Split series.
 */
export const D1_OSKAR = SQRT2 - 1;

/**
 * Exact WitEden Mixup Plus cut constants:
 *   D_IN  = 1 / (1 + 2 * sqrt(2))
 *   D_OUT = (1 + sqrt(2)) / (1 + 2 * sqrt(2))
 * Satisfies (1 - D_OUT) / sqrt(2) = D_IN and D_OUT - D_IN = sqrt(2) * D_IN = 1 - D_OUT.
 */
export const D_IN_PLUS = 1 / (1 + 2 * SQRT2);
export const D_OUT_PLUS = (1 + SQRT2) / (1 + 2 * SQRT2);

/**
 * Exact WitEden 30° Mixup cut constants:
 *   T1 = (sqrt(3) - 1) / 4
 *   T2 = 2 * T1 = (sqrt(3) - 1) / 2
 *   T3 = (1 + 2 * T1) / sqrt(3)
 * Rotating [T2, T3] at z = 1 by +30° maps it onto [-T1, +T1].
 */
export const T1_30 = (SQRT3 - 1) / 4;
export const T2_30 = 2 * T1_30;
export const T3_30 = (1 + 2 * T1_30) / SQRT3;

/**
 * LimCube 4x4 Mixup I & IV (30° 4-layer Mixup) cut constants in [-1, 1]^3 normalized cube units:
 *   T_LIM4  = (sqrt(3) - 1) / (2 + sqrt(3)) = 3*sqrt(3) - 5 ≈ 0.1961524  (corner cut / half-center)
 *   C1_LIM4 = (1 - 2 * T_LIM4) / sqrt(3) ≈ 0.3508530  (inner wing B1 -> inner-edge B2)
 *   C2_LIM4 = 1 / sqrt(3) ≈ 0.5773503                 (B2 -> B3, maps to 0 under 30°)
 *   C3_LIM4 = (1 + 2 * T_LIM4) / sqrt(3) ≈ 0.8038476  (B3 -> outer-edge B4, satisfies 1 - C3_LIM4 = T_LIM4)
 *
 * Fitted from rectified face-on photos of black stickered (TwistyPuzzles Museum pkey=5342, TheCubicle,
 * Konrad t=37268) Mixup I and black/stickerless Mixup IV.
 */
export const T_LIM4 = (SQRT3 - 1) / (2 + SQRT3);
export const C1_LIM4 = (1 - 2 * T_LIM4) / SQRT3;
export const C2_LIM4 = 1 / SQRT3;
export const C3_LIM4 = (1 + 2 * T_LIM4) / SQRT3;

/**
 * MF8 Son-Mum 3x3 V1 (Mike Armbrust, 2017) cut constants, in half-edge units:
 *   SON_A = 1 / (1 + 2*sqrt(2))  = 0.2612  (the "son" 3x3 seams at +-a, same number as D_IN_PLUS)
 *   SON_B = 2 * SON_A            = 0.5224  (the layer planes: outer layers z > b, middle slab |s| <= b)
 *   SON_K = sqrt(2) * SON_B      = 0.7388  (apex depth of the slanted son-block walls)
 * Fitted from a photo (tools/sonmum1/fit_face.py: b = 0.527, a = 0.264) and fixed by the 45 degree
 * realignment condition b = (1 - a) / sqrt(2): a middle slab turned 45 degrees carries a son seam
 * (u = -+a on the face) exactly onto a layer plane (x = b), so the son pieces split across layers.
 */
export const SON_A = 1 / (1 + 2 * SQRT2);
export const SON_B = 2 * SON_A;
export const SON_K = SQRT2 * SON_B;

/**
 * 30 degree Octahedral Mixup Type II: the layer planes sit a little further out than on the cube (2 * T1_30 / 2 = 0.183).
 * Fitted on two photos, tools/octa/fit.py: 0.2013 and 0.1971; Dice 0.943/0.916 with 0.200 against 0.907/0.897 with 0.183.
 */
export const D_OCTA_30 = 0.2;

/**
 * How deep octahedral Mixup pieces may rub in a turn, in cube units (0.08 = 2.6 mm of a 66 mm core). The IV rubs 0.07 at
 * the tips of its pieces on the very first turn of a side, which the real one makes; anything that really stands in the
 * way is 0.18 deep or more on every one of these puzzles, so the exact number does not matter.
 */
export const OCTA_PLAY = 0.08;

/** Physical cube half-edge in millimetres (~66 mm overall cube). */
export const HALF_SIZE_MM = 33.0;

/** Total per-face gap between adjacent piece shells (~0.24 mm total seam). */
export const PIECE_GAP_MM = 0.24;

/** Bevel width along outer cube-face edges in mm. */
export const BEVEL_OUTER_MM = 0.42;

/** Bevel width along internal cut walls in mm. */
export const BEVEL_CUT_MM = 0.26;

/** Legacy alias for outer bevel width in mm. */
export const BEVEL_RADIUS_MM = BEVEL_OUTER_MM;

/** Core sphere radius per Mixup family in normalized [-1, 1] cube units. */
export function coreRadiusForFamily(family: 'oskar' | 'edge-split' | 'plus' | '30deg' | 'limcube4v4' | 'limcube-master' | 'sonmum' | 'sonmum-v1' | 'sonmum4-v2' | 'sonmum4-v3' | 'sonmum-hybrid' | 'octahedral' | 'icosahedral', mech?: 'oskar' | 'plus' | '30deg'): number {
  switch (family === 'octahedral' ? mech! : family) {
    case 'sonmum-v1':
    case 'sonmum4-v2':
    case 'sonmum4-v3':
    case 'sonmum-hybrid':
      return 0.5;
    case 'oskar':
    case 'icosahedral':
    case 'edge-split':
      return 0.685;
    case 'plus':
      return 0.665;
    case '30deg':
    case 'limcube4v4':
    case 'limcube-master':
      return 0.705;
    case 'sonmum':
      // Inside the inner faces of the face cells (|x| = D = 5/9); the corner and edge cells sit further out.
      return 0.545;
  }
}

/** Default margin from outer sticker polygon edge to face boundary in mm. */
export const STICKER_INSET_MM = 1.15;

/** The same on the Icosahedral Mixup, fitted on the shop's photo (tools/icosa/layover.py). */
export const ICOSA_INSET_MM = 1.8;

/** Sticker lift above plastic face in mm. */
export const STICKER_LIFT_MM = 0.08;

export const PLASTIC_COLOR = 0x16171a;

export const FACE_COLORS: Record<FaceId, number> = {
  U: 0xf6f6f4,
  D: 0xffd500,
  F: 0x009e60,
  B: 0x0051ba,
  R: 0xd0192b,
  L: 0xff6200,
};

/** LimCube 3x3 Mixup Ultimate: pink opposite red, grey opposite yellow, blue opposite green (shop and owner's photos). */
export const ULTIMATE_COLORS: Record<FaceId, number> = {
  U: 0xf7a8cf,
  D: 0xf4331f,
  F: 0xb4b8bc,
  B: 0xf2e600,
  R: 0x1f78d1,
  L: 0x4fd61f,
};

export const AXIS_NAMES: readonly ['X', 'Y', 'Z'] = ['X', 'Y', 'Z'];
