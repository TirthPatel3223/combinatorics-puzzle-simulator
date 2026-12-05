import type { Face } from './geometry';

/**
 * Physical dimensions, palettes, and rendering settings for the Unified 3×3×3 Gear Family.
 * Model units: 1.0 = 30 mm (standard 60 mm Gear Cube sits in [-1, 1]³).
 */

export const EDGE_MM = 60;
export const MM = 2 / EDGE_MM;

/** Standard Meffert's / Western 6-color scheme (U white, D yellow, F green, B blue, R red, L orange). */
export const SIX_COLORS: Readonly<Record<Face, string>> = {
  U: '#f5f5f2',
  D: '#ffd21f',
  F: '#11a94f',
  B: '#1557d6',
  R: '#d0142c',
  L: '#ff6b1a',
};

/** Meffert's classic purple-instead-of-orange Gear Cube / Gear Ball / Gear Barrel accent palette option. */
export const MEFFERTS_PURPLE_COLORS: Readonly<Record<Face, string>> = {
  U: '#f5f5f2',
  D: '#ffd21f',
  F: '#11a94f',
  B: '#1557d6',
  R: '#d0142c',
  L: '#8b2fc9',
};

/**
 * 20:6 spherical bevel-gear parameters (proven conjugate meshing with zero interference):
 *  - Corner ring around each face axis: 20 teeth (pitch 18°), pitch cone half-angle 73.30°.
 *  - Edge gear cog around each radial edge axis: 6 teeth (pitch 60°), pitch cone half-angle 16.70°.
 *  - Turning an outer face 180° CW orbits the middle slice 90° CW and spins its 4 edge gears +300° CCW
 *    (= 5 teeth = -60° mod 360°), matching the real Oskar van Deventer / Meffert's Gear Cube!
 */
export const GEAR_SPEC = {
  edgeTeeth: 6,
  cornerRingTeeth: 20,
  /** Pitch cone half-angle of the 6-tooth edge gear (arctan(6/20) = 16.6992°). */
  pitchAngleRad: Math.atan(6 / 20),
  /** Edge gear tooth root/pitch/tip tangents on z_local = 1 (authentic Meffert's proportions). */
  edgeRootR: 0.202,
  edgePitchR: 0.264,
  edgeTipR: 0.316,
  /** Corner ring tooth tip/root tangents of complementary angle (x / sqrt(y²+z²)). */
  cornerTipTan: 0.218,   // extends into edge valley (0.202 + 0.016 clearance)
  cornerRootTan: 0.332,  // clears edge tooth tip (0.316 + 0.016 clearance)
  /** Smooth cut tangent used on non-geared edges (Extreme / Ultimate E-slice). */
  smoothCutTan: 0.332,
  /** Centre square half-width on z = 1 (clears corner tooth tips at 0.218 during mid-turn sweeps). */
  centreHalf: 0.206,
  /** Minimum coordinate ratio on the adjacent face for edge bases (clears sweeping edge cog tips at 0.316). */
  edgeBaseMinCoord: 0.328,
  /** Edge base lateral half-tangent (x / sqrt(y²+z²)), clearing corner tooth tips at 0.218. */
  edgeBaseHalfTan: 0.204,
  /** Edge base inner arc radius clearing the full 360° sweep of the 6-tooth edge gear (tip 0.316). */
  edgeBaseClearR: 0.328,
  /** Core sphere radius in model units (keeps internal core solid, matte black, and clear of all pieces). */
  coreRadius: 0.85,
  /** Sticker inset margin (in model units: 0.036 ≈ 1.08 mm). */
  stickerMargin: 0.036,
  /** Slimmer sticker margin for inner edge-base stickers on Gear Cube Ultimate. */
  edgeBaseStickerMargin: 0.022,
  /** Sticker corner rounding radius (in model units: 0.022 ≈ 0.66 mm). */
  stickerCornerR: 0.022,
  /** Sticker lift above surface (0.0025 ≈ 0.075 mm). */
  stickerLift: 0.0025,
  /** Cube outer edge bevel distance (plane x + y = 2 - bevel). */
  cubeEdgeBevel: 0.055,
  /** Cube vertex chamfer distance (plane x + y + z = 3 - cornerBevel). */
  cubeVertexBevel: 0.12,
} as const;

export const LOOK = {
  bodyColor: '#15161a',
  coreColor: '#0b0c0f',
  bodyRoughness: 0.34,
  bodyClearcoat: 0.38,
  bodyClearcoatRoughness: 0.22,
  stickerRoughness: 0.38,
  stickerClearcoat: 0.22,
  stickerClearcoatRoughness: 0.28,
  highlightLayer: '#60a5fa',
  highlightSlice: '#a5f3fc',
  highlightBlocker: '#f43f5e',
} as const;

export const TIMING = {
  /** Duration of one 180° geared turn (or 90° free turn on Extreme/Ultimate). */
  moveMs: 360,
  fastMoveMs: 80,
} as const;
