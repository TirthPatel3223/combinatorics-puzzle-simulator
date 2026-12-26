/**
 * Proportions of the Pyraminx family (docs/pyraminxes.md), fitted to photos with tools/tetra/layover.py and
 * tools/tetra/rectify.py. Lengths are in units of the frame: the inscribed sphere of the flat tetrahedron has radius 1,
 * its faces have sides of 4.90, corners 2.83 and side middles 1.41 from their middle.
 */
/** The bulge of an arc from the middle of a face to its foot on the side (share 0.226) that starts out level. */
const LEVEL = 0.0592;

export const PYRA = {
  /** Corner Twist and Boomerang: their grooves are straight. */
  twist: { bulge: 0 },
  boomerang: { bulge: 0 },
  /** Size of the triangle in the middle of a face, as a share of the face. */
  duo: { triangle: 0.376 },
  windmill: { triangle: 0.363 },
  /** ... and how far from the corner, as a share of the side, its lines reach the edges. */
  triangle: { triangle: 0.318, foot: 0.344 },
  bead: { radius: 0.58 },
  /** Where a groove meets the puzzle's edge (share of the side, from the corner) and how far it bends. */
  maple: { foot: 0.161, bulge: 0.085 },
  /** Bent so that a groove runs level through the middle of the face: the six lines there leave equal angles. */
  petal: { circle: 1.28, foot: 0.226, bulge: LEVEL },
  timeWheel: { circle: 1.231, foot: 0.226, bulge: LEVEL },
  coin: { circle: 1.33, dip: 0.455 },
  /**
   * Clover: a groove is a Bezier curve. Its top is `dip` above the middle, where it runs level for `flat`; it reaches the corner
   * at the angle `end` to the side, straight for `steep`. That follows the circle of radius 2.34 that fits the photos.
   */
  clover: { dip: 0.245, flat: 1.2, steep: 1, end: (55 * Math.PI) / 180 },
  /**
   * Puffed-up puzzles: radius of the balls the faces are part of (tools/tetra/curved.py), and the heights of the cuts on a
   * corner's axis from the top. With many layers the cuts are cones: `slopes` is the height the first and the last one gain per
   * unit away from the axis. All grooves meet in points, which leaves only one set of heights (tools/tetra/grid.py); a free fit gave the same within 0.05.
   */
  professor: { ball: 5.9, heights: [1.447, 0.900, 0.340, -0.281], slopes: [0.2, 0.2] },
  yuxin5: { ball: 4.1, heights: [1.429, 0.942, 0.418, -0.152], slopes: [0.16, 0.086] },
  shengshou6: { ball: 2.96, heights: [1.322, 0.955, 0.575, 0.177, -0.266], slopes: [0.234, 0.141] },
  royal: { ball: 3, heights: [1.223, 0.836, 0.452, 0.049, -0.410], slopes: [0.3, 0.3] },
  /** The Jing's cuts go through its middle (0.009, 0.027 on two photos): it is a Skewb. */
  jing: { ball: 2.6, cut: 0 },
  flatJing: { cut: -0.186 },
  void: { cut: -0.0755 },
  /** Thirds of the height, as on every Pyraminx. */
  pyraminx: { heights: [5 / 3, 1 / 3] },
  /** DNA: thickness of the plastic, width of the bars along the sides of corners and edges, and of the slats between the openings. */
  dna: { wall: 0.16, bar: 0.19, edgeBar: 0.135, slat: 0.12 },
  tricky: { cut: Math.sqrt(3) / 3, support: { ball: 0.97, stalk: { tiles: 3, from: 0.9, to: 1.3, foot: 0.2 } } },
  /** Gemini: how far the cuts of the 1x3x3 are from the middle. Its axes run along two opposite edges (tools/tetra/gemini.py). */
  gemini: { cut: 0.527 },
  mutabilis: { deg: 30 },
  /** Star: angles in radians, of the turning axes from the corners and of the cones round them, and how far out the cones have their tips. */
  star: { axis: 0.501, angle: 1.197, tip: 0.636 },
  /**
   * More Madness: sold as 130 by 85 mm. With short edges of exactly two thirds all neighbouring faces meet with cosine 1/7,
   * which is also how far the cuts are from the middle (they divide every edge in sevenths): turned cuts then land on others.
   */
  madness: { short: 2 / 3, cut: 1 / 7 },
  fot: { cut: -0.176, depth: 0.55 },
  /** Tori: balls of the faces, a ball that trims the corners, how softly they blend, radius and flare of the holes (tools/tetra/tori.py). */
  tori: { ball: 1.401, trim: 1.533, blend: 0.08, hole: 0.243, flare: 0.14, meet: 1 },
} as const;
