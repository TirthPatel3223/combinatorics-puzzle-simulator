/**
 * Constants of the MFJS MeiLong Skewb Mixup series (I, II, III — MoYu / MoFang JiaoShi, 2021).
 * Change physical & visual parameters here only.
 *
 * Model units: the cube is [-1, 1]^3, so 1 unit = half an edge = 30.6 mm on the 61.2 mm puzzle.
 */

export type MixupVariant = 1 | 2 | 3;

export interface VariantMeta {
  readonly variant: MixupVariant;
  readonly tabId: 'mfjs-meilong-skewb-mixup-1' | 'mfjs-meilong-skewb-mixup-2' | 'mfjs-meilong-skewb-mixup-3';
  readonly name: string;
  readonly altName: string;
  readonly sizeMm: string;
  readonly slices: number;
  readonly circleStepDeg: 180 | 90 | 60;
  readonly movingPieces: number;
  readonly stickers: number;
  readonly stickersPerFace: number;
  readonly cubicleUrl: string;
  readonly scrambleCycles: number;
}

export const VARIANT_INFO: Readonly<Record<MixupVariant, VariantMeta>> = {
  1: {
    variant: 1,
    tabId: 'mfjs-meilong-skewb-mixup-1',
    name: 'MFJS MeiLong Skewb Mixup I',
    altName: 'HunYuan Oblique Turning Cube V1',
    sizeMm: '61.2 × 61.2 × 61.2',
    slices: 1,
    circleStepDeg: 180,
    movingPieces: 38,
    stickers: 54,
    stickersPerFace: 9,
    cubicleUrl: 'https://www.thecubicle.com/products/mfjs-meilong-skewb-mixup-i',
    scrambleCycles: 18,
  },
  2: {
    variant: 2,
    tabId: 'mfjs-meilong-skewb-mixup-2',
    name: 'MFJS MeiLong Skewb Mixup II',
    altName: 'HunYuan Oblique Turning Cube V2',
    sizeMm: '61.2 × 61.2 × 61.2',
    slices: 2,
    circleStepDeg: 90,
    movingPieces: 62,
    stickers: 78,
    stickersPerFace: 13,
    cubicleUrl: 'https://www.thecubicle.com/products/mfjs-meilong-skewb-mixup-ii',
    scrambleCycles: 20,
  },
  3: {
    variant: 3,
    tabId: 'mfjs-meilong-skewb-mixup-3',
    name: 'MFJS MeiLong Skewb Mixup III',
    altName: 'HunYuan Oblique Turning Cube V3',
    sizeMm: '61.2 × 61.2 × 61.2',
    slices: 3,
    circleStepDeg: 60,
    movingPieces: 86,
    stickers: 102,
    stickersPerFace: 17,
    cubicleUrl: 'https://www.thecubicle.com/products/mfjs-meilong-skewb-mixup-iii',
    scrambleCycles: 22,
  },
};

export const PUZZLE_INFO = VARIANT_INFO[1];

export const EDGE_MM = 61.2;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

/**
 * Standard Western MoYu MeiLong stickerless bright color scheme, verified across
 * SpeedCubeShop, TheCubicle, and CubingOutLoud product photos:
 *   U = White, D = Yellow, F = Green, B = Blue, R = Red, L = Orange.
 */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#f4f4f1',
  D: '#ffd21f',
  F: '#10a64e',
  B: '#1c86e0',
  R: '#d51c2f',
  L: '#ff7417',
};

/**
 * Face pattern constants in normalized cube units [-1, 1]^2 (identical across Mixup I, II, III):
 *   - Fitted face circle center offset c = 0.5 * t = 0.5174 (t = 1.0348, ~1.06 mm outside face).
 *   - Fitted face circle radius r = 0.4308, giving 3D sphere radius R_s = hypot(r, t - 1) = 0.4322 (13.23 mm).
 *   - Mixup II slices each semicircle at 90° around the circle axis; Mixup III slices at 60° & 120°.
 */
export const PATTERN = {
  circleCenterOffset: 0.5174,
  circleFaceRadius: 0.4308,
  sphereCenterFactor: 2 * 0.5174,
  sphereRadius: Math.hypot(0.4308, 2 * 0.5174 - 1),
  coreR: 0.46,
} as const;

export const LOOK = {
  coreColor: '#121316',
  /** Glossy black plastic body the vinyl stickers sit on (matches the Puppet Cubes). */
  bodyColor: '#16181d',
  /** Sticker inset from the outer cube edges (mm). */
  stickerOuterMarginMm: 1.45,
  /** Sticker inset from cut walls and the circle rims, beyond the half gap (mm). */
  stickerCutMarginMm: 0.85,
  /** Sticker height above the body face (mm). */
  stickerLiftMm: 0.06,
  /** Sticker thickness buried into the body (model units; hidden). */
  stickerDepth: 0.03,
  /** Tight physical gap between adjacent stickerless pieces (mm). */
  gapMm: 0.34,
  /** Outer cube edge rounding radius (mm). */
  boxRoundMm: 0.85,
  /** Cut edge bevel radius (mm). */
  cutRoundMm: 0.36,
  /** Subtle darkening factor on internal walls and undersides so stickerless seams read crisply. */
  wallShade: 0.86,
  underShade: 0.70,
  /** Tessellation resolution for spheres & bevels. */
  sphereSegments: 48,
} as const;

export const TIMING = {
  /** Duration of a 60°/120° Skewb turn or circle turn (ms). */
  turnMs: 300,
  /** Duration per move during scramble playback (ms). */
  scrambleMoveMs: 65,
  scrambleMixupCycles: 18,
} as const;
