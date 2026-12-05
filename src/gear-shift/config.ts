/**
 * Physical & visual parameters for Meffert's Gear Shift (2011), designed by Oskar van Deventer
 * from an idea by Bram Cohen.
 *
 * All 8 corners are full-depth spherical bevel gears sitting on the 8 body diagonals (±1,±1,±1)/√3,
 * sliced directly by the outer cube faces so the colored stickers cover every gear tooth:
 *   - 4 Large corners (8 teeth, pitch 45°, 8 discrete states) on UFR, UBL, DFL, DBR
 *   - 4 Small corners (5 teeth, pitch 72°, 5 discrete states) on UFL, UBR, DFR, DBL
 *
 * Exact design phase (measured from Jim Storer's, Jaap's, and RedKB's Meffert's Gear Shift photos):
 *   - Large tooth phase p_L = 5/6 (37.5° CCW from X-edge) puts a valley squarely on the F/B face
 *     diagonal (2 symmetric teeth on F/B, 3 chiral teeth on U/D and R/L).
 *   - Small tooth phase p_S = 2/3 (48.0° CCW from X-edge, p_L + p_S ≡ 1/2 mod 1) puts 2 symmetric
 *     teeth on F/B and places the 5th tooth directly along the Z-parallel cube edges (shared between
 *     U/D and R/L), giving exact mirror symmetry between the X and Y axes.
 */

import type { Face } from './geometry';

const DEG = Math.PI / 180;

export const EDGE_MM = 57.2; // 2.25 inches (Jim Storer's measurement)
export const MM = 2 / EDGE_MM;

export const INTER_AXIS_ANGLE = Math.acos(1 / 3); // 70.5288° between adjacent cube diagonals

/** Exact spherical pitch cone half-angles solving sin(aL)/sin(aS) = 8/5 and aL + aS = acos(1/3). */
export const SMALL_PITCH_ANGLE = Math.atan2(
  Math.sin(INTER_AXIS_ANGLE),
  8 / 5 + Math.cos(INTER_AXIS_ANGLE),
); // 25.996°
export const LARGE_PITCH_ANGLE = INTER_AXIS_ANGLE - SMALL_PITCH_ANGLE; // 44.533°

/** Exact Meffert's Gear Shift tooth phases around the corner body diagonals. */
export const LARGE_PHASE_RAD = (5 / 6) * ((2 * Math.PI) / 8); // 37.5°
export const SMALL_PHASE_RAD = (2 / 3) * ((2 * Math.PI) / 5); // 48.0°

/**
 * Multi-photo fitted spherical bevel-gear parameters (0.935 consensus Dice against Storer U/F/R,
 * Jaap U, and RedKB U; 5.58° continuous spherical meshing clearance across the full tooth cycle).
 */
export const GEAR_PROFILE = {
  large: {
    teeth: 8,
    rootAngle: 30.94 * DEG,
    tipAngle: 49.88 * DEG,
    phaseRad: LARGE_PHASE_RAD,
    tipFrac: 0.133,
    rootFrac: 0.333,
    flankMid: 0.394,
    samplesPerTooth: 28,
  },
  small: {
    teeth: 5,
    rootAngle: 13.33 * DEG,
    tipAngle: 31.05 * DEG,
    phaseRad: SMALL_PHASE_RAD,
    tipFrac: 0.096,
    rootFrac: 0.410,
    flankMid: 0.695,
    samplesPerTooth: 28,
  },
} as const;

export const SPEC = {
  sizeMm: EDGE_MM,
  halfSize: 1.0,
  /** Outer cube edge bevel width (leaves flat plateau out to ~0.978, rounded smoothly by fillet). */
  bevel: 0.022,
  largeTeeth: 8,
  smallTeeth: 5,
  /** Inner spherical cavity radius where corner gears clear the central 3-axis sliding core. */
  bodyInnerRadius: 0.56,
  /** Central dark matte 3-axis sliding core hub & ribbed rails (matching Storer's pulled-apart photo). */
  coreRadius: 0.43,
  railHalfWidth: 0.095,
  railHalfLength: 0.66,
  /** Half-offset each 4-corner half slides out along X/Y/Z when pulled apart (total gap = 0.52). */
  splitHalfOffset: 0.26,
  /** Uniform black plastic border around every flat toothed sticker (fitted: 0.0406). */
  stickerInset: 0.0405,
  /** Corner rounding of the flat toothed stickers (fitted: 0.0368). */
  stickerRound: 0.0365,
  /** Subtle lift of planar stickers above the flat cube face. */
  stickerLift: 0.0028,
  /** Rolling-ball rounding radii for glossy black plastic edges (model units; ~0.55 mm outer). */
  roundOuter: 0.020,
  roundInner: 0.012,
  filletStep: 0.036,
  filletArcStepDeg: 18,
} as const;

export const LARGE_ROOT_ANGLE = GEAR_PROFILE.large.rootAngle;
export const LARGE_TIP_ANGLE = GEAR_PROFILE.large.tipAngle;
export const SMALL_ROOT_ANGLE = GEAR_PROFILE.small.rootAngle;
export const SMALL_TIP_ANGLE = GEAR_PROFILE.small.tipAngle;

/**
 * Authentic Meffert's 2011 Challenge Gear Shift fluorescent 6-color scheme
 * (verified from Jim Storer's photos, Jaap's photo, and RedKB's unboxing):
 *   U (+Y): Fluorescent Yellow   <->  D (-Y): Fluorescent Orange
 *   R (+X): Blue                 <->  L (-X): Fluorescent Green
 *   F (+Z): Fluorescent Red      <->  B (-Z): Fluorescent Pink
 */
export const COLORS: Readonly<Record<Face, string>> = {
  U: '#e5f638', // fluorescent yellow-lime
  D: '#ff8a14', // fluorescent orange
  F: '#fa462e', // fluorescent vermilion red
  B: '#ff4eb8', // fluorescent hot pink
  R: '#1e7be0', // bright blue
  L: '#27df58', // fluorescent green
};

export const LOOK = {
  bodyColor: '#141416',
  bodyRoughness: 0.24,
  bodyClearcoat: 0.55,
  bodyClearcoatRoughness: 0.16,
  coreColor: '#0e0f12',
  railColor: '#17191f',
  stickerRoughness: 0.30,
  stickerClearcoat: 0.24,
  stickerClearcoatRoughness: 0.22,
  highlightEmissive: 0x1e2d45,
} as const;

export const TIMING = {
  /** Base animation duration for a single tooth step (pull + spin + push, or pure spin if split). */
  pullMs: 135,
  spinStepMs: 210,
  spinMultiExtraMs: 80,
  pushMs: 135,
  splitToggleMs: 220,
  /** Speed multiplier when playing animated scramble moves. */
  scrambleSpeedBoost: 2.35,
} as const;
