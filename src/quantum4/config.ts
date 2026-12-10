export const EDGE_MM = 66;
export const MM = 2 / EDGE_MM;

/** Cut plane depth (normalized in [-1, 1]^3) for all 6 faces and 12 edges (~17.42 mm on 66 mm cube). */
export const CUT_D = 0.528;

/** Inner horizontal cut line on surface z = +-1 induced by adjacent edge planes: 1 - sqrt(2) * CUT_D (~0.2533). */
export const CUT_CROSS = 1 - Math.SQRT2 * CUT_D;

/** Top/Bottom X and trapezoid diagonal intercept on surface z = +-1: sqrt(2) * CUT_D (~0.7467). */
export const EDGE_LINE = Math.SQRT2 * CUT_D;

/** Central X cut slope |u| / |v| = 1 / sqrt(2) (~35.2644 deg), exact tetrahedral/cubic angle. */
export const CENTER_X_SLOPE = Math.SQRT1_2;

/**
 * Surface atoms smaller than this are cutting slivers, not plastic. The face-cut line, the band seam and
 * the edge diagonal nearly (not exactly) meet at 48 points, leaving a ~1 mm triangle on every Central-X
 * pentagon and small triangle (6.9e-6 each; the smallest real atom is 5.4e-3). Real pieces have no such
 * point, and keeping it bandages every edge turn that follows a face quarter turn.
 */
export const SLIVER_MAX_VOLUME = 1e-4;

/** Straddle tolerance in normalized units (~0.26 mm on a 66 mm cube). */
export const STRADDLE_TOL = 0.008;

/** Non-overlap tolerance in normalized units (~0.33 mm). */
export const OVERLAP_TOL = 0.01;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export type EdgeId =
  | 'UF'
  | 'UB'
  | 'UR'
  | 'UL'
  | 'DF'
  | 'DB'
  | 'DR'
  | 'DL'
  | 'FR'
  | 'FL'
  | 'BR'
  | 'BL';
export type AxisId = FaceId | EdgeId;

export const FACE_ORDER: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];
export const EDGE_ORDER: readonly EdgeId[] = [
  'UF',
  'UB',
  'UR',
  'UL',
  'FR',
  'FL',
  'BR',
  'BL',
  'DF',
  'DB',
  'DR',
  'DL',
];

export const FACE_SET: ReadonlySet<string> = new Set(FACE_ORDER);
export const EDGE_SET: ReadonlySet<string> = new Set(EDGE_ORDER);

/** Exact solved sticker palette calibrated to Black/Stickerless mf8 Quantum Cube V4 photos (F=White, U=Green, L=Red). */
export const FACE_COLORS: Record<FaceId, number> = {
  F: 0xf4f4f1, // White
  B: 0xf5d616, // Yellow
  U: 0x0b9e4b, // Green
  D: 0x1565c0, // Blue
  L: 0xd82820, // Red
  R: 0xf56a12, // Orange
};

export const LOOK = {
  bodyColor: 0x131418,
  gapMm: 0.36,
  bevelOuterMm: 0.52,
  bevelCutMm: 0.24,
  stickerLiftMm: 0.12,
  /** Visible flat black plastic border inside the outer cube bevel (`bevelOuterMm`). */
  stickerFlatOuterMm: 0.72,
  /** Visible flat black plastic border inside every cut seam's beveled top plateau (`gap/sinθ + bevelOuterMm`). */
  stickerFlatCutMm: 0.46,
  stickerCornerMm: 0.38,
  coreRadius: 0.44,
} as const;

export const TIMING = {
  moveMs: 260,
  fastMoveMs: 165,
  /** A scramble is over 200 moves, all of them played: about 20 s at this pace. */
  scrambleMoveMs: 90,
} as const;

export const SCRAMBLE_DEFAULT_SEED = 20260421;
