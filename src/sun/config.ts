export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

export type SunVariantId = 'standard' | 'bandaged';

export interface SunVariantDef {
  readonly id: SunVariantId;
  readonly name: string;
  readonly year: number;
  readonly itemNo: string;
  readonly pieces: number;
  readonly shapesPerFace: number;
  readonly totalStickers: number;
  readonly bandaged: boolean;
  readonly subtitle: string;
  readonly about: string;
}

export const SUN_VARIANTS: Readonly<Record<SunVariantId, SunVariantDef>> = {
  standard: {
    id: 'standard',
    name: 'MF8 Sun Cube',
    year: 2017,
    itemNo: 'mf8-6-204',
    pieces: 122,
    shapesPerFace: 25,
    totalStickers: 150,
    bandaged: false,
    subtitle: 'mf8 · 122-piece 45°-jumbling 6-axis cube',
    about:
      'On the mf8 Sun Cube, D1 = √2 − 1 aligns the regular-octagon center cuts with the outer corners, ' +
      'eliminating the Bagua Cube’s thin edge bars (122 pieces, 25 shapes per face). Turning any face 45° ' +
      'shifts the corners into a star silhouette and lets orthogonal faces trade kites and center wedges.',
  },
  bandaged: {
    id: 'bandaged',
    name: 'MF8 Bandaged Sun Cube',
    year: 2017,
    itemNo: 'mf8-6-205',
    pieces: 98,
    shapesPerFace: 21,
    totalStickers: 126,
    bandaged: true,
    subtitle: 'mf8 · 98-piece partially bandaged 45° Sun Cube',
    about:
      'The mf8 Bandaged Sun Cube merges each edge’s outer X-triangle with one left/right kite pair into a ' +
      '2-colored wedge (98 pieces, 21 shapes per face). Only one diagonal cut survives per edge, so 45° turns ' +
      'selectively unlock only aligned orthogonal axes while bandaging the rest.',
  },
};

/** Real physical edge length printed on the mf8 Sun Cube packaging (66 mm). */
export const EDGE_MM = 66;

/** Half-extent of the normalized cube `[-1, 1]^3` per millimetre. */
export const MM = 2 / EDGE_MM;

/**
 * Primary face-turning ring cut distance from the origin (`|u|, |w|, h = D1`).
 * Equals `sqrt(2) - 1 ≈ 0.41421` so the center is a regular octagon and `D2 = 1 - D1*sqrt(2) = D1`,
 * eliminating the DaYan Bagua Cube's thin 2-colored edge bars.
 */
export const CUT_D1 = Math.SQRT2 - 1;

/** Diagonal corner-triangle cut (`|u ± w| = C = D1 * sqrt(2) = 2 - sqrt(2)`). */
export const CUT_C = 2 - Math.SQRT2;

/** Signed-distance overlap threshold used when checking 45° / 90° swept collisions. */
export const OVERLAP_TOL = 0.012;

/** Tolerance for deciding whether a piece straddles the `n · x = D1` cut plane. */
export const STRADDLE_TOL = 0.01;

export const FACE_ORDER: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

/** Western BOY color scheme matching mf8 Sun Cube stock stickers. */
export const FACE_COLORS: Record<FaceId, number> = {
  U: 0xf5f5f2,
  D: 0xffd21f,
  F: 0x11a94f,
  B: 0x1557d6,
  R: 0xd0142c,
  L: 0xff6a13,
};

export interface SunLookDims {
  bodyColor: number;
  coreColor: number;
  coreRadiusMm: number;
  gapMm: number;
  bevelOuterMm: number;
  bevelCutMm: number;
  stickerOuterMarginMm: number;
  stickerCutMarginMm: number;
  stickerLiftMm: number;
  stickerCornerMm: number;
}

export const LOOK: SunLookDims = {
  bodyColor: 0x181a1f,
  coreColor: 0x14161a,
  coreRadiusMm: 22.8,
  gapMm: 0.34,
  bevelOuterMm: 0.52,
  bevelCutMm: 0.34,
  stickerOuterMarginMm: 1.68,
  stickerCutMarginMm: 0.72,
  stickerLiftMm: 0.06,
  stickerCornerMm: 0.52,
};

export const TIMING = {
  turnMs: 280,
  scrambleStepMs: 70,
  scrambleLength: 26,
  undoStepMs: 160,
} as const;
