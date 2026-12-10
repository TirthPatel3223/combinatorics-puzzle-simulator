export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

/** Real physical edge length of the DaYan Bagua Cube (57 mm). */
export const EDGE_MM = 57;

/** Half-extent of the normalized cube `[-1, 1]^3` per millimetre. */
export const MM = 2 / EDGE_MM;

/** Primary face-turning ring cut distance from the origin (`|u|, |w|, h = D1`). */
export const CUT_D1 = 0.462;

/** Diagonal corner-triangle cut (`|u ± w| = C`). Equals `CUT_D1 * sqrt(2)` so diagonal cuts align with `±CUT_D1` after a 45° turn. */
export const CUT_C = CUT_D1 * Math.SQRT2;

/** Secondary inner cut separating thin 2-colored edge bars from kite pieces (`|t| = D2 = 1 - C`). */
export const CUT_D2 = 1 - CUT_C;

/** Signed-distance overlap threshold used when checking 45° / 90° swept collisions. */
export const OVERLAP_TOL = 0.012;

/** Tolerance for deciding whether a piece straddles the `n · x = D1` cut plane. */
export const STRADDLE_TOL = 0.01;

export const FACE_ORDER: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

/** Western BOY color scheme matching DaYan Bagua Cube stock stickers. */
export const FACE_COLORS: Record<FaceId, number> = {
  U: 0xf5f5f2,
  D: 0xffd21f,
  F: 0x11a94f,
  B: 0x1557d6,
  R: 0xd0142c,
  L: 0xff6a13,
};

export interface BaguaLookDims {
  bodyColor: number;
  coreColor: number;
  coreRadiusMm: number;
  gapMm: number;
  bevelOuterMm: number;
  bevelCutMm: number;
  bevelDepthMm: number;
  stickerOuterMarginMm: number;
  stickerCutMarginMm: number;
  stickerThinCutMarginMm: number;
  stickerLiftMm: number;
  stickerCornerMm: number;
}

export const LOOK: BaguaLookDims = {
  bodyColor: 0x181a1f,
  coreColor: 0x14161a,
  coreRadiusMm: 22.0,
  gapMm: 0.3,
  bevelOuterMm: 0.42,
  bevelCutMm: 0.28,
  bevelDepthMm: 0.32,
  stickerOuterMarginMm: 1.42,
  stickerCutMarginMm: 0.62,
  stickerThinCutMarginMm: 0.44,
  stickerLiftMm: 0.06,
  stickerCornerMm: 0.42,
};

export const TIMING = {
  turnMs: 280,
  scrambleStepMs: 70,
  scrambleLength: 26,
  undoStepMs: 160,
} as const;
