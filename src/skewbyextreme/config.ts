/**
 * Constants for the LimCube Skewby Copter Extreme (Morpho Aureola). Change them here only.
 *
 * Model units: the cube is [-1, 1]^3, so 1 unit = half the edge length.
 */

/** Edge length of the real puzzle (Twisty Puzzles museum: 66 mm). */
export const EDGE_MM = 66;

/** Model units per millimetre. */
export const MM = 2 / EDGE_MM;

/** Radius of the fixed ball core the pieces hook into (estimated from disassembly photos). */
export const CORE_R = 0.55;

/**
 * Radius of the black ball drawn inside the pieces. Every piece reaches from the core to beyond
 * radius 1, however it has been turned, so this ball only shows through the thin gaps. Without it
 * the straight cuts would be slits you can see right through.
 */
export const SHADOW_R = 0.94;

/**
 * Half-angle of the edge cuts, in degrees. Fitted to a near face-on museum photo by least squares
 * on the groove centrelines (sharp peak at 37.5 degrees; 45 would meet at the face centre, but the
 * real face has a small centre square, so the cones are shallower). See docs/limcube-skewby-copter-extreme.md.
 */
export const CAP_DEG = 37.5;

/** Standard scheme: white top, green front, red right (yellow / blue / orange opposite). */
export const COLORS = {
  U: '#f5f5f2',
  D: '#ffd21f',
  F: '#11a94f',
  B: '#1557d6',
  R: '#d0142c',
  L: '#ff6a13',
} as const;

/**
 * Physical look in millimetres. The sticker inset and corner rounding were measured on a face-on
 * photo: neighbouring stickers are about 2.6 mm apart.
 */
export const LOOK = {
  bodyColor: '#141416',
  coreColor: '#0b0b0d',
  gapMm: 0.3,
  stickerInsetMm: 1.2,
  stickerRadiusMm: 1.1,
  stickerLiftMm: 0.06,
  coneSegments: 256,
  edgeRoundMm: 0.5,
  cutRoundMm: 0.25,
  filletStepMm: 1.0,
  filletArcStepDeg: 15,
};

export const TIMING = {
  /** Duration of a half turn; shorter turns are quicker. */
  moveMs: 320,
  /** Per move while a scramble plays. */
  scrambleMs: 70,
};
