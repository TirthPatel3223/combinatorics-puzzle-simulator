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
 * Face pattern, measured on a rectified near-face-on photo (tools/discrete-pyraminx). Distances are
 * fractions of the face's circumradius (centre to a tip), so they hold for any puzzle size.
 *
 * Every tetrahedron face shows 13 pieces: 6 long blade triangles (two at each tip), 6 small wing
 * triangles in a pinwheel and one tiny centre cap. A "half edge" owns one blade and two wings.
 */
export const PATTERN = {
  /** The blade's inner end, on the tip's axis: this far from the face centre. */
  bladeFoot: 0.38,
  /**
   * Each wing is the 60 degree sector of the face between a tip axis and the next edge-midpoint line, under its
   * blade's base, cut off bluntly at this distance from the face centre (fitted: 0.096).
   */
  wingTrunc: 0.096,
  /** The channel towards each edge midpoint tapers: half its width, as a fraction of the face radius, at 0.1 from the centre and at the midpoint. */
  chanInner: 0.012,
  chanOuter: 0.004,
  /** Circumradius of the centre cap's triangle. */
  capR: 0.1,
};

/** Half-size of a core cell (a corner of the 2x2x2 ball core) and the gap between neighbouring cells. */
export const CELL = { size: 0.41, gap: 0.03 };

/** Radius of the dark ball that shows through the gaps. */
export const CORE_R = 0.5;

/** How deep a wing sits under the face surface. */
export const WING_DEPTH = 0.2;

/** Plastic gap between neighbouring pieces, in model units, and the rounding of their edges. */
export const LOOK = {
  /** Gap between a blade and its wing, and between the two blades at a tip (a hairline in the photos: 0.007 of the face radius). */
  gapHair: 0.006,
  /** Gap between the two wings either side of a tip axis (0.043 of the face radius). */
  gapChannel: 0.07, // the gap across a tip axis; the channels to the edge midpoints taper (PATTERN.chanInner/chanOuter)
  bevel: 0.02,
  /** Side walls and inner faces are this much darker than the piece colour (the gaps are shadowed). */
  wall: 0.3,
  /** Distance of the dark interior's faces from the centre (a face of the pyramid is at 0.577). */
  shadowFace: 0.4,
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
