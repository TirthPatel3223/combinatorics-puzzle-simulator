import type { FaceId } from './geometry';

export type PaletteId = 'western' | 'crazybad';

/**
 * High-contrast, vivid sticker palettes (matched to NeutralToneMapping and the existing simulators):
 *  - western:  standard WCA / TwistyTex scheme (U white, D yellow, F green, B blue, R red, L orange)
 *  - crazybad: Calvin's CrazyBad 4×4×5 scheme (U orange cap, D red, F green, B blue, R white, L yellow)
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
};

export const LOOK = {
  /** Base unit cubie spacing (in abstract cubie units = 1.0 before model auto-scaling). */
  cubieGap: 0.022,
  /** Rounded plastic body edge/corner fillet radius in cubie units. */
  cornerRadius: 0.115,
  /** Uniform black margin from cubie pitch edge to sticker edge in cubie units. */
  stickerMargin: 0.132,
  /** Rounded sticker corner radius in cubie units. */
  stickerRadius: 0.11,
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
} as const;
