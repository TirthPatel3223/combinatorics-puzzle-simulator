/**
 * Proportions of the Pyraminx family (docs/pyraminxes.md), fitted to photos with tools/tetra/layover.py and
 * tools/tetra/rectify.py. Lengths are in units of the frame: the inscribed sphere of the flat tetrahedron has radius 1,
 * its faces have sides of 4.90, corners 2.83 and side middles 1.41 from their middle.
 */
export const PYRA = {
  /** Size of the triangle in the middle of a face, as a share of the face. */
  duo: { triangle: 0.4 },
  windmill: { triangle: 0.32 },
  /** ... and how far from the corner, as a share of the side, its lines reach the edges. */
  triangle: { triangle: 0.3, foot: 0.34 },
  bead: { radius: 0.5 },
  /** Where a groove meets the puzzle's edge (share of the side, from the corner) and how far it bends. */
  maple: { foot: 0.18, bulge: 0.2 },
  petal: { circle: 1.0, foot: 0.26, bulge: 0.12 },
  timeWheel: { circle: 1.0, foot: 0.26, bulge: 0.12 },
  coin: { circle: 1.39, dip: 0.3 },
  clover: { dip: 0.32 },
  /**
   * Puffed-up puzzles: radius of the balls the faces are part of (tools/tetra/curved.py), and the heights of the cuts on a
   * corner's axis from the top. All grooves meet in points, which leaves only one set of heights for a radius (tools/tetra/grid.py).
   */
  professor: { ball: 4.2, heights: [1.572, 1.106, 0.536, -0.097] },
  yuxin5: { ball: 3.4, heights: [1.489, 1.06, 0.526, -0.079] },
  shengshou6: { ball: 2.9, heights: [1.479, 1.171, 0.78, 0.332, -0.166] },
  royal: { ball: 2.72, heights: [1.449, 1.151, 0.77, 0.332, -0.158] },
  /** The Jing's cuts go through its middle (0.009, 0.027 on two photos): it is a Skewb. */
  jing: { ball: 2.6, cut: 0 },
  flatJing: { cut: -0.05 },
  void: { cut: -0.05 },
  /** Thirds of the height, as on every Pyraminx. */
  pyraminx: { heights: [5 / 3, 1 / 3] },
  /** DNA: thickness of the plastic and width of its bars. */
  dna: { wall: 0.16, bar: 0.17 },
  tricky: { cut: Math.sqrt(3) / 3 },
  /** Gemini: rotation vector of the 1x3x3 in the frame, and how far its cuts are from the middle. */
  gemini: { turn: [0.5, 0.4, 0.2], cut: 0.45 },
  mutabilis: { deg: 15 },
  /** Star: angles in radians, of the turning axes from the corners and of the cones round them. */
  star: { axis: 0.48, angle: 0.62 },
  /** More Madness: edges in millimetres; cuts as shares of the way from the middle to a face: every edge is cut in sevenths. */
  madness: { long: 130, short: 85, cut: 1 / 7 },
  fot: { cut: -0.1, depth: 0.55 },
  tori: { ball: 2.4, blend: 0.16, hole: 0.42, flare: 0.12, meet: 1 },
} as const;
