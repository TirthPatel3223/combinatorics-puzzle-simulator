/**
 * Physical & visual specs for Calvin's Puzzle Bram & Oskar Gear 2×2 (Original, 2009)
 * and Bram & Oskar Gear 2×2 Plus (2015), designed by Oskar van Deventer from an idea by Bram Cohen.
 *
 * Geometry and gear ratios are calibrated directly against rectified multi-photo consensus masks
 * of real Calvin's Puzzle studio photos (Original: 0.961 Dice, Plus: 0.963 Dice):
 *
 *   - Original (`brams-gear-2x2`, 20:7):
 *       8 geared 2×2 corners forming a 20-tooth equatorial bevel ring (18° pitch, teeth at 9°, 27°, 45°)
 *       meshing with 8 flush-cut 7-tooth spherical bevel gears spaced evenly every 45° (±22.5° per face).
 *       Each 90° U/D turn orbits the 8 gears 45° and spins every gear +2.5 teeth (+5/14 turn = +128.57° CCW),
 *       tilting their flat cube-sliced outer faces proudly out of the cube plane!
 *       Move order: lcm(4, 8, 14) = 56 on U/D; side faces R2/L2/F2/B2 flip 180° (order 2).
 *
 *   - Plus (`brams-gear-2x2-plus`, 20:6 + 8 exposed sliders):
 *       Same 20-tooth equatorial corner ring meshing with 8 flush-cut 6-tooth spherical bevel gears
 *       spaced in alternating 54°/36° pairs (±27°, ±63° in Even belt phase; ±18°, ±72° in Odd belt phase
 *       after an odd number of U/D quarter turns). Eight exposed, stickered curved vertical slider bars
 *       ride in the wide 54° gaps flanking the face centers (Even) or corner edges (Odd).
 *       Each 90° U/D turn orbits the gears + sliders 45° and spins every 6-tooth gear +2.5 teeth
 *       (+5/12 turn = +150° CCW). Move order: lcm(4, 8, 12) = 24 on U/D; R2/L2/F2/B2 flip 180° (order 2).
 */

import type { Face } from './geometry';

const DEG = Math.PI / 180;

export type BramVariant = 'original' | 'plus';

export interface ToothProfile {
  readonly teeth: number;
  /** Cone half-angle (rad) to root valley (gear) or elevation above equator (corner). */
  readonly rootAngle: number;
  /** Cone half-angle (rad) to tooth tip (gear) or elevation above equator (corner). */
  readonly tipAngle: number;
  readonly tipFrac: number;
  readonly rootFrac: number;
  readonly flankMid: number;
  readonly samplesPerTooth: number;
}

export interface SliderProfile {
  /** Inner & outer azimuth bounds (rad) measured from the face center seam (Even belt phase). */
  readonly phiIn: number;
  readonly phiOut: number;
  /** Vertical cone elevation half-angle (rad) above/below the equator. */
  readonly elevAngle: number;
  /** Angular clearance (rad) around the neighboring 6-tooth gear tip cone. */
  readonly gearClearAngle: number;
  readonly stickerInset: number;
  readonly stickerRound: number;
}

export interface BramGearSpec {
  readonly variant: BramVariant;
  readonly id: 'brams-gear-2x2' | 'brams-gear-2x2-plus';
  readonly title: string;
  readonly year: number;
  readonly sizeMm: number;
  readonly gearTeeth: 7 | 6;
  readonly cornerRingTeeth: 20;
  /** Discrete half-tooth spin units per full 360° gear rotation (14 on 7T, 12 on 6T). */
  readonly spinMod: 14 | 12;
  /** Spin units added per 90° CW turn of U or D (+2.5 teeth = +5 half-teeth). */
  readonly spinStepPerQuarter: 5;
  /** Spin units added by a 180° side flip (R2/L2/F2/B2) around the gear's own radial axle. */
  readonly spinFlipHalfTurn: 7 | 6;
  /**
   * Home azimuth offset (rad) of the left-side (even) gear relative to -22.5°:
   *   - Original (20:7): 0° (uniform ±22.5° spacing)
   *   - Plus (20:6): -4.5° (gears sit at ±27.0° in Even phase, ±18.0° in Odd phase)
   */
  readonly evenAzimuthShift: number;
  readonly gearProfile: ToothProfile;
  /** Corner ring profile measured as elevation above the equator y = 0 (root > tip). */
  readonly cornerProfile: ToothProfile;
  readonly sliderProfile: SliderProfile | null;
  readonly cubeBevel: number;
  readonly cornerSeam: number;
  readonly cornerStickerInset: number;
  readonly cornerStickerRound: number;
  readonly udStickerInset: number;
  readonly udStickerRound: number;
  readonly gearStickerInset: number;
  readonly gearStickerRound: number;
  readonly stickerLift: number;
  readonly bodyInnerRadius: number;
  readonly coreRadius: number;
  readonly roundOuter: number;
  readonly roundInner: number;
  readonly filletStep: number;
  readonly filletArcStepDeg: number;
  readonly hasExposedSliders: boolean;
}

function makeSpec(variant: BramVariant): BramGearSpec {
  if (variant === 'original') {
    return {
      variant: 'original',
      id: 'brams-gear-2x2',
      title: 'Bram & Oskar Gear 2×2',
      year: 2009,
      sizeMm: 60,
      gearTeeth: 7,
      cornerRingTeeth: 20,
      spinMod: 14,
      spinStepPerQuarter: 5,
      spinFlipHalfTurn: 7,
      evenAzimuthShift: 0,
      // Multi-photo fitted 20:7 profile (Dice 0.961 against 5-photo consensus, 2.34° continuous clearance)
      gearProfile: {
        teeth: 7,
        rootAngle: 14.34 * DEG,
        tipAngle: 21.11 * DEG,
        tipFrac: 0.225,
        rootFrac: 0.548,
        flankMid: 0.496,
        samplesPerTooth: 22,
      },
      cornerProfile: {
        teeth: 20,
        rootAngle: 23.45 * DEG,
        tipAngle: 17.51 * DEG,
        tipFrac: 0.326,
        rootFrac: 0.450,
        flankMid: 0.403,
        samplesPerTooth: 12,
      },
      sliderProfile: null,
      cubeBevel: 0.024,
      cornerSeam: 0.007,
      cornerStickerInset: 0.044,
      cornerStickerRound: 0.011,
      udStickerInset: 0.048,
      udStickerRound: 0.042,
      gearStickerInset: 0.022,
      gearStickerRound: 0.011,
      stickerLift: 0.0028,
      bodyInnerRadius: 0.60,
      coreRadius: 0.56,
      roundOuter: 0.018,
      roundInner: 0.010,
      filletStep: 0.036,
      filletArcStepDeg: 20,
      hasExposedSliders: false,
    };
  }
  return {
    variant: 'plus',
    id: 'brams-gear-2x2-plus',
    title: 'Bram & Oskar Gear 2×2 Plus',
    year: 2015,
    sizeMm: 60,
    gearTeeth: 6,
    cornerRingTeeth: 20,
    spinMod: 12,
    spinStepPerQuarter: 5,
    spinFlipHalfTurn: 6,
    evenAzimuthShift: -4.5 * DEG, // Even slots sit at -27°, +63°, +153°, -117° (54°/36° alternating pairs!)
    // Multi-photo fitted 20:6 profile (Dice 0.963 against 3-photo consensus, 2.11° continuous clearance)
    gearProfile: {
      teeth: 6,
      rootAngle: 11.78 * DEG,
      tipAngle: 17.20 * DEG,
      tipFrac: 0.292,
      rootFrac: 0.384,
      flankMid: 0.568,
      samplesPerTooth: 24,
    },
    cornerProfile: {
      teeth: 20,
      rootAngle: 19.31 * DEG,
      tipAngle: 14.64 * DEG,
      tipFrac: 0.141,
      rootFrac: 0.372,
      flankMid: 0.373,
      samplesPerTooth: 12,
    },
    sliderProfile: {
      phiIn: 1.90 * DEG,
      phiOut: 9.8 * DEG,
      elevAngle: 11.25 * DEG,
      gearClearAngle: 1.10 * DEG,
      stickerInset: 0.013,
      stickerRound: 0.007,
    },
    cubeBevel: 0.028,
    cornerSeam: 0.007,
    cornerStickerInset: 0.040,
    cornerStickerRound: 0.011,
    udStickerInset: 0.048,
    udStickerRound: 0.042,
    gearStickerInset: 0.028,
    gearStickerRound: 0.009,
    stickerLift: 0.0028,
    bodyInnerRadius: 0.60,
    coreRadius: 0.56,
    roundOuter: 0.018,
    roundInner: 0.010,
    filletStep: 0.036,
    filletArcStepDeg: 20,
    hasExposedSliders: true,
  };
}

export const BRAM_SPECS: Readonly<Record<BramVariant, BramGearSpec>> = {
  original: makeSpec('original'),
  plus: makeSpec('plus'),
};

export const CUBE_HALF = 1.0;

/**
 * Authentic Calvin's Puzzle 6-color Western scheme (verified from studio photos):
 *   U (+Y): White (plain 2×2)  <->  D (-Y): Yellow (plain 2×2)
 *   F (+Z): Green (geared)     <->  B (-Z): Blue (geared)
 *   R (+X): Red (geared)       <->  L (-X): Orange (geared)
 */
export const COLORS: Readonly<Record<Face, string>> = {
  U: '#f4f5f7', // white
  D: '#ffd500', // yellow
  F: '#12a846', // green
  B: '#0a56cf', // blue
  R: '#d8191e', // red
  L: '#ff6b08', // orange
};

export const LOOK = {
  bodyColor: '#141416',
  bodyRoughness: 0.24,
  bodyClearcoat: 0.55,
  bodyClearcoatRoughness: 0.16,
  coreColor: '#0e0f12',
  stickerRoughness: 0.24,
  stickerClearcoat: 0.30,
  stickerClearcoatRoughness: 0.20,
  highlightEmissive: 0x1d2c42,
} as const;

export const TIMING = {
  quarterMs: 300,
  halfMs: 360,
  scrambleSpeedBoost: 2.8,
} as const;
