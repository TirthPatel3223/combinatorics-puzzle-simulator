/**
 * Calibrated physical & CSG specs for Oskar van Deventer's / CubeTwist Geared 5×5×5 (2010 / 2015).
 *
 * Dimensions are derived from 4-photo D4 perspective rectification (`gc_8233`–`gc_8236`, 75 mm outer
 * width -> normalized `halfSize = 1.0`, `1.0 unit = 37.5 mm`, `1 mm = 0.02667 u`):
 *   - 4:40 differential gearing: outer layers (|coord| = 2) turn only 180°, driving inner
 *     slices (|coord| = 1) at exact half-speed 90°.
 *   - Each 4-flute wing gear (52) orbits 90° with its arced carrier (`wingCarrier` bearing two outer
 *     `53` bullets) while spinning 10/4 = 2.5 revolutions (900° ≡ 180° flip) relative to its carrier.
 *   - Each `tcenter` carrier (`5` bearing two inner `53` bullets) orbits 90° while its 4-petal `+`
 *     cross pinion (`51`) spins 10/4 = 2.5 revolutions (900° ≡ 180° ≡ 0° mod 90°) between Center
 *     (`2`, 16 teeth) and Midge (`4`, 4 inner teeth).
 */

export const SPEC = {
  sizeMm: 75,
  halfSize: 1.0,
  /** Edge & vertex chamfers before rolling-ball rounding (~0.4 mm / 0.8 mm). */
  edgeBevel: 0.011,
  vertexBevel: 0.022,

  /** Normalized pitch planes in [-1, +1] matching the real 75 mm cube lattice. */
  axisCenter: 0.402,
  padCenter: 0.793,
  wingCenter: 0.402,
  toothPitch: 0.15,

  /** Spherical internal core shell & non-overlapping track layers (`patent_0` / `patent_1`). */
  coreRadius: 0.618,
  outerFootRMin: 0.628,
  outerFootRMax: 0.658,
  innerTrackRMin: 0.674,
  innerTrackRMax: 0.715,
  crownBackZ: 0.858,

  /** Center (`2`): raised central tile + 16-tooth recessed bevel crown. */
  centerBezelHalf: 0.198,
  centerFlangeZ: 0.985,
  centerRootHalf: 0.238,
  centerToothTipInner: 0.334,
  centerToothTipOuter: 0.324,
  centerPadHalf: 0.161,
  centerPadCornerR: 0.030,

  /** Corner (`3`) & Midge (`4`) pads and gear crowns. */
  outerPadHalf: 0.165,
  outerPadCornerR: 0.034,

  /** X-center (`[1,1,2]`): square post & sticker pad. */
  xCenterPostHalf: 0.053,
  xCenterPostCornerR: 0.015,
  xCenterPadHalf: 0.043,
  xCenterPadCornerR: 0.012,

  /** T-center (`[0,1,2]`): carrier bar `5` + inner `53` bullets + `51` 4-petal pinion. */
  tCarrierHalfSpan: 0.334,
  tCarrierHalfWidth: 0.047,
  pinionOuterTipR: 0.095,
  pinionHubR: 0.037,
  pinionPetalHalfW: 0.018,
  pinionCenterZ: 0.950,
  pinionTopZ: 0.992,

  /** Wing (`52`) 4-flute gear & `wingCarrier` outer `53` bullets. */
  wingTeeth: 4,
  wingPivotOffset: 1.02,
  bulletPlinthTopZ: 0.994,
  bulletMargin: 0.009,

  /** Rolling-ball fillets & surface normals. */
  roundOuter: 0.010,
  roundInner: 0.006,
  filletStep: 0.016,
  filletArcStepDeg: 24,

  /** Crisp raised vinyl stickers matching the rest of the simulator. */
  stickerLift: 0.004,
} as const;

export const COLORS = {
  U: 0xf4f5f7, // white
  D: 0xffd21f, // yellow
  F: 0x17a84b, // green
  B: 0x1663d6, // blue
  L: 0xff7718, // orange
  R: 0xd92626, // red
} as const;

export const LOOK = {
  bodyColor: 0x141416,
  bodyRoughness: 0.26,
  clearcoat: 0.42,
  clearcoatRoughness: 0.16,
  wingBodyColor: 0x1a1c22,
  coreColor: 0x0e0f12,
  stickerRoughness: 0.30,
  highlightEmissive: 0x1e2c44,
} as const;

export const TIMING = {
  /** Base duration for one 180° outer / 90° inner / 900° wing-spin turn. */
  turnMs: 480,
  /** Speedup multiplier when playing back a full scramble sequence. */
  scrambleSpeedBoost: 2.8,
} as const;
