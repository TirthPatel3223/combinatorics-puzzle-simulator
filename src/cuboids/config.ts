import type { FaceId } from './geometry';

export type PaletteId = 'western' | 'crazybad' | 'ziina' | 'crossoid' | 'l-cube' | 't-cube' | 'trio' | 'tomz';

/**
 * High-contrast, vivid sticker palettes (matched to NeutralToneMapping and the existing simulators):
 *  - western:  standard WCA / TwistyTex scheme (U white, D yellow, F green, B blue, R red, L orange)
 *  - crazybad: Calvin's CrazyBad 4×4×5 scheme (U orange cap, D red, F green, B blue, R white, L yellow)
 *  - the others: read off the shop photographs of one puzzle each
 */
export const STICKER_PALETTES: Readonly<Record<PaletteId, Readonly<Record<FaceId, number>>>> = {
  western: {
    U: 0xf4f6fa,
    D: 0xffd500,
    F: 0x00a650,
    B: 0x0052d9,
    R: 0xd91e2a,
    L: 0xff6e00,
  },
  crazybad: {
    U: 0xff6e00,
    D: 0xd91e2a,
    F: 0x00a650,
    B: 0x0052d9,
    R: 0xf4f6fa,
    L: 0xffd500,
  },
  ziina: {
    U: 0x00a650,
    D: 0x0052d9,
    F: 0xffd500,
    B: 0xf4f6fa,
    R: 0xd91e2a,
    L: 0xff6e00,
  },
  crossoid: {
    U: 0xffd500,
    D: 0xf4f6fa,
    F: 0xd91e2a,
    B: 0xff6e00,
    R: 0x00a650,
    L: 0x0052d9,
  },
  'l-cube': {
    U: 0x00a650,
    D: 0x0052d9,
    F: 0xff6e00,
    B: 0xd91e2a,
    R: 0xffd500,
    L: 0xf4f6fa,
  },
  't-cube': {
    U: 0xd91e2a,
    D: 0xff6e00,
    F: 0x0052d9,
    B: 0x00a650,
    R: 0xf4f6fa,
    L: 0xffd500,
  },
  trio: {
    U: 0xff6e00,
    D: 0xd91e2a,
    F: 0x00a650,
    B: 0x0052d9,
    R: 0xf4f6fa,
    L: 0xffd500,
  },
  tomz: {
    U: 0xd91e2a,
    D: 0xff6e00,
    F: 0x00a650,
    B: 0x0052d9,
    R: 0xffd500,
    L: 0xf4f6fa,
  },
};

export interface CuboidLook {
  readonly cornerRadius: number;
  /** Border beside the stickers. Without one it follows from the size of the puzzle (`stickerMarginOf`). */
  readonly stickerMargin?: number;
  /** The most a sticker's corner is rounded. */
  readonly stickerRadius: number;
}

/**
 * Border beside the stickers in cubies, for a puzzle that is `layers` cubies long. It grows a little with the puzzle, whose cubies
 * are drawn smaller, so that the black lines stay narrow on the small ones and do not vanish on the big ones.
 */
export const stickerMarginOf = (layers: number): number => Math.min(0.1, Math.max(0.06, 0.045 + 0.005 * layers));

/** Rounding of a sticker's corners: a share of its shorter side, so that narrow stickers stay rectangles, and no more than `most`. */
export const stickerCorner = (width: number, height: number, most: number): number => Math.min(most, 0.07 * Math.min(width, height));

/** Rounding of the stickers beside and inside a circle, which are too narrow for more. */
export const CIRCLE_STICKER_RADIUS = 0.045;

/** Lift of the stickers on hidden sides, in cubies. Two of them can lie face to face in one gap, so it is less than half of `cubieGap`. */
export const INNER_STICKER_LIFT = 0.009;

/** Width of the coloured strips on the stickers of the TomZ Super 4×4×6, in cubies. Measured on the shop photograph. */
export const FRAME_STRIP = 0.19;

export const LOOK = {
  /** Base unit cubie spacing (in abstract cubie units = 1.0 before model auto-scaling). */
  cubieGap: 0.022,
  /** Rounding of the plastic's edges and corners in cubie units: crisp edges, only softened. The real puzzles are often rounder. */
  cornerRadius: 0.04,
  /** The most a sticker's corner is rounded, in cubie units; see `stickerCorner`. */
  stickerRadius: 0.1,
  /** Sticker relief lift above flat plastic face in cubie units. */
  stickerLift: 0.015,

  bodyColor: 0x15171b,
  bodyRoughness: 0.25,
  bodyClearcoat: 0.45,
  bodyClearcoatRoughness: 0.18,
  coreColor: 0x0a0b0e,

  stickerRoughness: 0.34,
  stickerClearcoat: 0.2,
  stickerClearcoatRoughness: 0.28,

  highlightMoving: 0x38bdf8,
  highlightMovingIntensity: 0.28,
  highlightBlocker: 0xf43f5e,
  highlightBlockerIntensity: 0.56,
} as const;

export const TIMING = {
  moveMs: 245,
  fastMoveMs: 65,
  /** A turn of a scramble's last stage, slow enough to follow. */
  jumbleMs: 150,
} as const;
