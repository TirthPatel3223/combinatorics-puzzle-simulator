import type { Face } from './geometry';
import { CORNER_MM, EDGE_BEVEL_YF_MM, EDGE_INSET_MM, PADDING_MM } from './stickers';

/**
 * Constants for Meffert's Mixup Gear Cube (Geared Mixup, Oskar van Deventer 2010 / Meffert's 2014).
 * Model units: 1.0 = 30 mm (60 mm cube in [-1, 1]³).
 *
 * Exact 16:4 conjugate bevel-gear geometry:
 *  - 8 solid geared corners (each carrying 3 outer V-chevron stickers + 3 inner diagonal teardrop
 *    pin stickers connected over a recessed spherical gear-track floor).
 *  - 18 four-tooth radial gears (6 '+' centres + 12 'T'-lobed edges) generated from the same 4-tooth
 *    radial gear cone, freely trading places across the 18 radial slots!
 *  - On every 90° CW face turn: the perpendicular middle ring orbits 45° CW (2 corner-ring teeth) and
 *    each of its 8 four-tooth radial gears spins +180° CCW (+2 quarter turns) about its outward axis.
 */

export const EDGE_MM = 60;
/** Model units per millimetre. */
export const MM = 2 / EDGE_MM;

/**
 * Authentic Meffert's Black-Body Geared Mixup colour scheme & chirality:
 * Red opposite White, Yellow opposite Orange, Green opposite Blue.
 * Oriented with White on top (U) and Green in front (F) to match the webapp convention
 * (a 180° z-turn shows Storer's Red-top / Green-front / Yellow-right view identically).
 */
export const COLORS: Readonly<Record<Face, string>> = {
  U: '#f5f5f2', // white (opposite red)
  D: '#d81e28', // red (opposite white)
  F: '#19a84a', // green (opposite blue)
  B: '#1557d6', // blue (opposite green)
  R: '#ff6f1a', // orange (opposite yellow)
  L: '#ffd21f', // yellow (opposite orange)
};

export const DIM = {
  /** Uniform plastic border around the '+' centre, corner V-chevron and teardrop pin stickers (mm). */
  paddingMm: PADDING_MM,
  /** Inset of the 'T'-edge roof sticker from its 45° roof plastic plateau (mm). */
  edgeInsetMm: EDGE_INSET_MM,
  /** Corner radius applied to the 'T'-edge roof sticker tips (mm). */
  edgeStickerRoundMm: 0.22,
  /** Where the 45° edge crest bevel plane cuts the F face (y_F in mm -> crest ~42.1 mm from centre). */
  edgeBevelYfMm: EDGE_BEVEL_YF_MM,
  /** Where the corner's cube-edge bevel starts on each face (one padding past the V-chevron). */
  cornerBevelStartMm: CORNER_MM.ue + PADDING_MM,
  /** Small vertex bevel at (±1, ±1, ±1) in mm along the body diagonal from the sharp cube vertex. */
  cornerVertexBevelMm: 1.85,
  /** Half-gap between adjacent octant floor shells (mm). */
  gapMm: 0.15,
  /** Dark matte core sphere radius (mm). */
  coreRadiusMm: 23.0,
  /** Outer radius of each corner's recessed octant floor connecting its V-chevron & 3 teardrop pins (mm). */
  cornerFloorOuterMm: 24.30,
  /** Inner radius where the 4-tooth centre & edge gear cones start (0.25 mm clear of corner floor). */
  gearFloorInnerMm: 24.55,
  /** Lift of stickers above their flat plastic face plane (mm). */
  stickerLiftMm: 0.05,
  /** Rolling-ball outer edge rounding radius (mm). */
  roundOuterMm: 0.42,
  /** Rolling-ball inner edge rounding radius (mm). */
  roundInnerMm: 0.25,
} as const;

export const LOOK = {
  bodyColor: '#15161a',
  coreColor: '#0b0c0f',
  bodyRoughness: 0.34,
  bodyClearcoat: 0.38,
  bodyClearcoatRoughness: 0.22,
  stickerRoughness: 0.36,
  stickerClearcoat: 0.24,
  stickerClearcoatRoughness: 0.26,
  highlightLayer: '#60a5fa',
  highlightRing: '#a5f3fc',
  coreSegments: 72,
  offsetSegments: 48,
  filletStepMm: 1.0,
  filletArcStepDeg: 18,
} as const;

export const TIMING = {
  moveMs: 420,
  fastMoveMs: 80,
} as const;
