import type { Vec3 } from '../puzzle/vec';

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export type SliceId = 'M' | 'E' | 'S';
export type TurnAxisId = FaceId | SliceId;
export type PuppetVariantId = 'v1' | 'v2';

export interface PuppetVariantDef {
  readonly id: PuppetVariantId;
  readonly name: string;
  readonly shortName: string;
  readonly year: number;
  readonly itemNo: string;
  readonly movingPieces: number;
  readonly exteriorStickers: number;
  readonly totalStickers: number;
  readonly coreCenter: Vec3;
  readonly subtitle: string;
  readonly about: string;
}

export const PUPPET_VARIANTS: Readonly<Record<PuppetVariantId, PuppetVariantDef>> = {
  v1: {
    id: 'v1',
    name: 'MoYu Puppet Cube I',
    shortName: 'Puppet Cube I',
    year: 2020,
    itemNo: 'MF8821',
    movingPieces: 20,
    exteriorStickers: 30,
    totalStickers: 45,
    // Main Block (W-G-O) at FLD (-1,-1,+1); Antipodal Block (Y-B-R) at URB (+1,+1,-1).
    coreCenter: [0.25, 0.25, -0.25],
    subtitle: 'MoYu MeiLong · 20-piece offset-core bandaged 3×3',
    about:
      'MoYu MeiLong Puppet Cube I conceals an offset 3×3×3 mechanism shifted 7 mm toward the ' +
      'Yellow-Blue-Red Antipodal Block (AP), which fuses 7 inner pieces into one 2×2×2 corner. ' +
      'Three Big Blocks (BB) and three L-Shaped Blocks (LB) extend across the equator with spherical ' +
      'bowls that dynamically bandage orthogonal turns whenever a corner rotates out of cube alignment. ' +
      'Extrapolated here from the stickerless edition onto a glossy black body with vinyl stickers.',
  },
  v2: {
    id: 'v2',
    name: 'MoYu Puppet Cube II',
    shortName: 'Puppet Cube II',
    year: 2020,
    itemNo: 'MF8822',
    movingPieces: 26,
    exteriorStickers: 39,
    totalStickers: 54,
    // Main Block (W-G-R) at FRD (+1,-1,+1); free 3x3 subgrid corner (Y-B-O) at ULB (-1,+1,-1).
    coreCenter: [-0.25, 0.25, -0.25],
    subtitle: 'MoYu MeiLong · 26-piece offset-core 2×2/3×3 hybrid',
    about:
      'MoYu MeiLong Puppet Cube II un-fuses Puppet I’s Antipodal Block into a full 26-piece offset 3×3×3 ' +
      'mechanism shifted 7 mm toward the Yellow-Blue-Orange corner. That exposes a 3×3 subgrid on three ' +
      'faces and unlocks independent M, E, and S middle-slice turns as well as 1-layer outer turns ' +
      'around the spherical core bowls. Extrapolated here onto a black body with 54 vinyl stickers.',
  },
};

/** Real physical edge length of MoYu MeiLong Puppet Cube I & II (56 mm). */
export const EDGE_MM = 56;

/** Normalized cube [-1, 1]^3 units per millimetre. */
export const MM = 2 / EDGE_MM;

/**
 * Radius of the spherical cavity carved into extended corner skirts around `coreCenter`.
 * Inner 3×3×3 edges reach r = 0.75 * sqrt(2) ≈ 1.0607; r = 1.09 leaves ~0.82 mm clearance
 * so 3×3 slices and outer skirts pass cleanly without collision while corners lock each other.
 */
export const R_SPHERE = 1.09;

/** Radius of the central 6-axis spider core around `coreCenter`. */
export const R_CORE = 0.54;

/** Numeric tolerance for exact geometry comparisons. */
export const EXACT_TOL = 1e-5;

export const FACE_ORDER: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
export const SLICE_ORDER: readonly SliceId[] = ['M', 'E', 'S'] as const;

/** Standard Western BOY color scheme matching MoYu MeiLong Puppet Cube I & II. */
export const FACE_COLORS: Readonly<Record<FaceId, number>> = {
  U: 0x1557d6, // Blue
  D: 0x11a94f, // Green
  F: 0xf5f5f2, // White
  B: 0xffd21f, // Yellow
  R: 0xd0142c, // Red
  L: 0xff6a13, // Orange
};

export interface PuppetLookDims {
  bodyColor: number;
  coreColor: number;
  gapMm: number;
  bevelOuterMm: number;
  bevelCutMm: number;
  stickerOuterMarginMm: number;
  stickerCutMarginMm: number;
  stickerInnerMarginMm: number;
  stickerLiftMm: number;
  stickerCornerMm: number;
}

export const LOOK: PuppetLookDims = {
  bodyColor: 0x16181d,
  coreColor: 0x101216,
  gapMm: 0.36,
  bevelOuterMm: 0.65,
  bevelCutMm: 0.38,
  stickerOuterMarginMm: 1.45,
  stickerCutMarginMm: 0.85,
  stickerInnerMarginMm: 0.75,
  stickerLiftMm: 0.06,
  stickerCornerMm: 0.85,
};

export const TIMING = {
  turnMs: 280,
  scrambleStepMs: 80,
  undoStepMs: 170,
} as const;
