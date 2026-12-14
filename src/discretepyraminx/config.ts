/**
 * Constants for the LimCube (FangShi) Discrete Pyraminx. Change them here only.
 *
 * Model units: the 2x2x2 core sits inside the cube [-1, 1]^3, so 1 unit = half the cube's edge. The
 * tetrahedron is the cube's four alternate corners, so its edge is 2 sqrt(2) units = 108 mm on the real puzzle.
 */

/** Edge length of the real puzzle in mm (shop listings: 108 x 108 x 95 mm). */
export const EDGE_MM = 108;

/** Model units per millimetre. */
export const MM = (2 * Math.SQRT2) / EDGE_MM;

/**
 * Face pattern, measured on rectified near-face-on photos (tools/discrete-pyraminx). Distances are fractions of
 * the face's circumradius (centre to a tip), so they hold for any puzzle size.
 *
 * Every tetrahedron face shows 13 pieces: 6 long blade triangles (two at each tip), 6 small wing triangles in a
 * pinwheel and one tiny centre cap. A "half edge" owns one blade and two wings. The wing and cap outlines (rounded
 * triangles) live in outlines.ts, fitted to the traced photo contours.
 */
export const PATTERN = {
  /** The blade's inner end, on the tip's axis: this far from the face centre. */
  bladeFoot: 0.38,
  /**
   * The wings around the centre cap, tightened from the photo fit (the traced outlines include the dark rounded
   * rims, which made the gaps read wider than on the puzzle). Half widths of the gaps, as fractions of the face
   * radius: between the two wings on either side of a tip's axis (they belong to different bars), between the
   * two wings of one bar (along the bar's split), and between a wing and the cap.
   */
  wingAxisGap: 0.016,
  wingSplitGap: 0.007,
  wingCapGap: 0.012,
  /** Circumradius of the centre cap (the photo fit gave 0.1165). */
  capR: 0.125,
};

/**
 * The 2x2x2 core: eight dark cells, each an octant of a ball of radius BALL_R pushed out from the centre by
 * CELL_GAP so the seams show. The four cells that face the tetrahedron's faces carry a short post up to a coloured
 * cap, flush with the face.
 *
 * Every piece that turns about an axis through the centre keeps its distance from the centre, so wings lying
 * deeper than BALL_R can never touch the ball however the bars or the core turn.
 */
export const CELL_GAP = 0.014;
export const BALL_R = 0.45;

/** How deep a wing sits under the face surface: its underside stays outside the ball (face distance 0.577). */
export const WING_DEPTH = 0.105;

/** Edge rounding of the wings, caps and posts, and the colours of the dark insides. */
export const LOOK = {
  /** Gap between a blade and its wing, and between the two blades at a tip (a hairline in the photos, 0.007 of the face radius). */
  gapHair: 0.012,
  /** Rounded rim of wings and caps: the top surface curves down over this much. */
  rim: 0.02,
  /**
   * The plastic is coloured all through, so inner faces, walls and undersides show the piece colour too, a touch
   * darker (inner) and darker still at the bottom of a wall and underneath (innerLow) so the gaps still read.
   */
  inner: 0.9,
  innerLow: 0.72,
  bodyColor: '#17171a',
  coreColor: '#0c0c0e',
};

/** Solid plastic colours (stickerless: the pieces are coloured all through). */
export const COLORS = {
  blue: '#1f78e8',
  green: '#1fb53a',
  orange: '#ff6a10',
  yellow: '#d9e21a',
} as const;

export const TIMING = {
  /** Duration of a 90 degree turn; shorter turns are quicker. */
  moveMs: 380,
  /** Per move while a scramble plays. */
  scrambleMs: 150,
};
