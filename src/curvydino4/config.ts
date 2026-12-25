/**
 * Constants of the AJ 4x4 Curvy Dinominx (AJ, 2020). Change them here only; docs/aj-4x4-curvy-dinominx.md
 * says where each number comes from.
 *
 * Model units: the distance from the puzzle's centre to a face is 1.
 */

const PHI = (1 + Math.sqrt(5)) / 2;

/** Edge length in millimetres, as printed on the shop's photo (the museum measured 42). */
export const EDGE_MM = 40;
/** Millimetres to model units: the inradius of a dodecahedron is phi^2 / (2 sqrt(3 - phi)) edges. */
export const MM = (2 * Math.sqrt(3 - PHI)) / (PHI * PHI * EDGE_MM);
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Every corner has two cuts, spheres round one point on the corner's axis, a little outside the corner itself
 * (which is at 1.258). Fitted with the camera to four photos, each by itself (tools/curvydino4/fit.py):
 * centre 1.280, 1.276, 1.279, 1.272, outer radius 0.459, 0.457, 0.458, 0.455, inner 0.678, 0.676, 0.678, 0.674.
 * Giving each cut its own centre fits no better (total cost 1533 against 1527), nor do cones (1546). The
 * margins are small, so the hidden walls could be cones; the lines on the faces and the moves are the same.
 */
export const CENTER_DIST = 1.277;
/**
 * The outer cut. The spheres of the two corners of an edge just touch, as the cuts of a Dino Cube do: that is
 * the centre distance times the sine of half the angle between them (41.81°), 0.4557, and the fits agree.
 */
export const OUTER_RADIUS = CENTER_DIST * Math.sqrt((1 - Math.sqrt(5) / 3) / 2);
/** The inner cut. */
export const INNER_RADIUS = 0.677;

export const PUZZLE_INFO = {
  name: 'AJ 4x4 Curvy Dinominx',
  designer: 'AJ',
  year: 2020,
  edgeMm: EDGE_MM,
} as const;

/**
 * The 12 colours by face index (FACES in src/megaminx/geometry.ts), read off the shop's photos of the white,
 * grey, orange and blue faces, which together show how the two halves are turned against each other.
 */
export const FACE_COLORS: readonly number[] = [
  0xf4f4f1, // U   white
  0x0f9d58, // F   green
  0xd3222a, // R   red
  0x2347c5, // BR  blue
  0xf7b315, // BL  golden yellow
  0x9063cf, // L   purple
  0x8f9698, // D   grey
  0xf3e63a, // DR  lemon yellow
  0xec4899, // DBR pink
  0x16bccb, // B   turquoise
  0xff7a0d, // DBL orange
  0x35a6ee, // DL  light blue
];

export const LOOK = {
  plasticColor: 0x141517,
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Rounding of the cut edges. */
  bevelMm: 0.5,
  /** Rounding of the ridges between two faces. */
  ridgeMm: 1.2,
  /** Black between a sticker and its piece's edge (cut or ridge) on every side; the fits give 1.2 to 1.3 mm. */
  stickerMarginMm: 1.25,
  stickerCornerMm: 0.5,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 340,
  /** Turns in a scramble, three deals of the 40 layers (tools/curvydino4/mixing.gen.ts), and how fast each plays. */
  scrambleTurns: 120,
  scrambleMoveMs: 60,
} as const;
