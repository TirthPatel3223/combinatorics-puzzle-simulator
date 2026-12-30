/**
 * Physical dimensions, colour scheme, and timing for Calvin's CrazyBad 4×4×5 Cuboid
 * (Center-Shifted), designed by Dan Fast (CrazyBadCuber) on Tom van der Zanden's 4×4×6 mechanism.
 */

export type ColorId = 'orange' | 'red' | 'green' | 'white' | 'blue' | 'yellow';

/**
 * Official Calvin's Puzzle stock colour scheme (verified from TheCubicle studio photos and RedKB's
 * review): standard Western layout with Orange on the extended 5th-layer 4×4 top face (+Y) and Red
 * on the flush 4×4 bottom face (-Y).
 *
 * In the corner view (azimuth +45°, elevation +28°, looking at UFR):
 *   top (+Y) = Orange, front-left (+Z) = Green, front-right (+X) = White.
 */
export const COLORS: Readonly<Record<ColorId, string>> = {
  orange: '#ff6b1a',
  red: '#d0142c',
  green: '#11a94f',
  white: '#f5f5f2',
  blue: '#1557d6',
  yellow: '#ffd21f',
};

/** Physical size in millimetres: 4×4×5 uniform cubies of 15 mm pitch (60 × 60 × 75 mm). */
export const CUBIE_MM = 15.0;

/**
 * Scale from millimetres to Three.js model units.
 * At 0.03 units/mm: 1 cubie = 0.45 units, the 4×4×4 core spans [-0.90, +0.90]^3,
 * and the 5th cap layer spans y ∈ [+0.90, +1.35] (total height 2.25 units).
 * Even wildly shape-shifted states (bounding radius 1.855) stay comfortably inside the camera frame.
 */
export const MM_TO_UNIT = 0.03;
export const CUBIE_UNIT = CUBIE_MM * MM_TO_UNIT; // 0.45

/**
 * Physical surface look in millimetres, measured from TheCubicle studio photos and PuzzleMad
 * close-ups of the real CrazyBad 4×4×5:
 *   - pitch: 15.0 mm
 *   - inter-cubie gap: 0.30 mm (body width 14.70 mm, half-width 7.35 mm)
 *   - edge/corner rounding radius: 0.6 mm (crisper than the real one's 1.15 mm, to match the other cuboids)
 *   - sticker width: 11.30 mm (~75.3% of pitch, matching the 73–75% photo measurement;
 *     1.10 mm flat plastic rim outside every sticker before the bevel begins)
 *   - sticker corner radius: 1.55 mm
 *   - sticker thickness/lift: 0.08 mm above the flat plastic face
 */
export const LOOK = {
  bodyColor: '#141416',
  coreColor: '#0b0b0d',
  gapMm: 0.3,
  cornerRadiusMm: 0.6,
  stickerMarginFromPitchMm: 1.85, // (15.0 - 2*1.85) = 11.30 mm sticker width
  stickerRadiusMm: 1.55,
  stickerLiftMm: 0.08,
} as const;

export const TIMING = {
  moveMs: 260,
  fastMoveMs: 65,
} as const;
