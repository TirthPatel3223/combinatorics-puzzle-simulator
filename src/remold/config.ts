/**
 * Every measurement that was taken from photos, one place each. Lengths are in units of the solid's inradius (half the
 * side of a cube); how they were measured is told in docs/remold.md, the tools are in tools/remold.
 */

import type { Profile } from './surface';

export const FIT = {
  /** Notch planes, square to the cube's diagonals (three photos: 0.791). */
  xtreme: { notch: 0.791 },
  /** The mechanism's centre from the cube's (two photos). */
  mirrorSkewb: { center: [-0.161, 0.023, 0.1] },
  /** The mechanism turned in the cube, and the half that was turned before the cube was shaped (two photos). */
  ghostSkewb: { turn: [-0.402, -0.873, 0.6905], pre: 27.7 },
  /** Radius of the balls the faces are part of; half the side of the small square on a centre, and half the lines between its stickers. */
  pillowedSkewb: { ball: 2.74, square: 0.283, line: 0.013 },
  /** Heights of the six cuts of the 3x3x3 in the dodecahedron (two photos: 0.3416). */
  qjMegaminx: { cut: 0.3416 },
  icosaminx: { cut: 0.7216 },
  /** Turned cuts: height on the axis over the distance from it (three photos). */
  bubble: {
    curve: [[0, 0.75], [0.4, 0.75], [0.7, 0.736], [0.76, 0.721], [0.82, 0.659], [0.88, 0.6305], [0.94, 0.657], [1, 0.648]] as Profile,
    disc: 0.42,
  },
  baiNiao: { curve: [[0, 0.58], [0.3, 0.585], [0.55, 0.615], [0.7, 0.707], [0.85, 0.976]] as Profile },
  mirrorKilominx: { center: [-0.043, 0.117, 0.143] },
  /**
   * Half the height of the barrel, of radius 1; the borders of V1 and V2 and
   * how much wider they are on the side of V2, and along the edges of its ends; the frame and half the bars of the
   * hollow stickers, and how far their three bars meet from the sticker's middle, towards the end's middle or the barrel's. */
  barrel: { half: 0.856, border1: 0.05, border2: 0.032, side2: 0.042, rim2: 0.005, frame: 0.12, bar: 0.037, hubEnd: -0.046, hubSide: 0.005 },
  ahsoka: { cut: 0.581 },
  /** The mechanism turned in the body and the two layers turned before it was shaped, in degrees. */
  ghostMegaminx: {
    turn: [-1.0217, -2.1194, -1.1403],
    curve: [[0, 0.2], [0.25, 0.25], [0.45, 0.312], [0.65, 0.488], [0.85, 0.59], [1.05, 0.687]] as Profile,
    pre: [[3, 36], [5, 26.5]],
  },
  /** Cones: half-angle and how far out the tip is; the outer and then both layers of three faces turned. */
  ghostGigaminx: {
    turn: [1.015, -1.716, 0.787],
    outer: { angle: 0.957, tip: 0.124 },
    inner: { angle: 1.058, tip: 0.077 },
    pre: [[0, -4.9, -37.1], [3, -9.2, -16.1], [4, -34.2, -10.2]],
  },
  /** Heights of the cuts, and the radius of the round point. */
  conaminx: { layer: 1 / 3, tip: 5 / 3, nose: 0.13 },
  /**
   * How high the domes rise, the slope of the corners' grooves, the border and the rounding of the stickers, and on the corners the inner
   * edge of the ring and the edge of the panel in it: their distances from the groove and the ridges, how much they spread from
   * these a unit of length, and their rounding. */
  dinomorphix: {
    rise: 0.488, slope: 0.185, border: 0.133, corner: 0.21,
    ring: { groove: 0.337, ridge: 0.235, spread: 0.09, round: 0.2 },
    panel: { groove: 0.506, ridge: 0.255, spread: 0.2, round: 0.22 },
  },
  ghostPyraminx: { turn: [0.156, -0.851, 1.623], cuts: [-0.0177, -0.2324, 0.0711, 0.118], pre: 52.5 },
  /** Heights of the four cuts on the axes to the top, back, right and left corner. */
  mirrorPyraminx: { cuts: [-0.157, -0.377, -0.05, -0.21] },
  penrose: { round: 0.69 },
  /** Radius of the balls its faces are part of, and the height of the cuts of the tips. */
  pillowedPyraminx: { ball: 4.65, tip: 1.153 },
  /** Share of an edge from its corner to the cut of the tip. */
  pagoda: { tip: 0.475 },
  /**
   * Radius of the circle on a face, how far below the middle the inner curves pass, half the gaps between
   * the leaves of the windmill at the middle and at the circle, the radii of the white cones in them, and how deep these lie. */
  coin: { circle: 1.34, dip: 0.45 },
  windmill: { circle: 1.34, arm: 0.17, tail: 0.05, post: [0.13, 0.04], sunk: 0.03 },

  // ------------------------------------------------------------------ the 34 Skewb and Dino cubes (cubes.ts, docs/remold-cubes.md)
  qiyiSkewb: { border: 0.069 },
  dimensionSkewb: { border: 0.087, line: 0.094, more: 0.034 },
  /** Where the cuts cross a face's diagonal, times the square root of 2, from its middle: 0.5 divides the diagonal evenly. */
  masterSkewb: { cut: 0.53, border: 0.046 },
  dinoSkewb: { cut: 0.35, dino: 1, border: 0.038 },
  masterF: { tip: 1.47, cut: 0.48, border: 0.038 },
  /** The cuts miss the middle by `off`: 0.414 leads them through the corners of the cube. */
  xSkewb: { off: 0.4142, border: 0.06 },
  gridSkewb: { x: 1, y: 1, z: 0.47, border: 0.063 },
  squished: { squash: 0.5, border: 0.057 },
  nested: { squash: 0.5, inner: 0.58, border: 0.052 },
  phoenix: { slope: 0.92, reach: 2.11, lean: -0.41, border: 0.092, more: 0.048, rise: 0.02 },
  rhombohedron: { r: 3.35, border: 0.062 },
  mf8Dino: { border: 0.05 },
  pillowDino: { r: 2.9, border: 0.058 },
  voidDino: { r: 3, hole: 0.12, ring: 0.21, border: 0.05 },
  dinoCylinder: { r: 1, half: 1, border: 0.062 },
  redi: { cut: 0.33, border: 0.034 },
  barrelRedi: { cut: 0.33, r: 1.05, half: 1 },
  petals: { r: 1.4142, hole: 0.05 },
  superIvy: { center: 1.18 },
  rex: { center: 2.69, border: 0.042 },
  dimensionIvy: { r: 1.95, border: 0.1, line: 0.105, more: 0.04 },
  redCotton: { radii: [0.586, 1, 1.4142] },
  evgeniyCurvy: { points: [[0.135, 0.135], [-0.03, 0.31], [-0.12, 0.46], [-0.16, 0.57], [-0.37, 0.63], [-0.46, 0.82], [-0.47, 0.95], [-0.47, 1.02]], border: 0.045 },
  bubbleSkewb: { ring: 0.643, hole: 0.495, border: 0.035 },
  domino: { border: 0.049 },
  /** The window's half diagonal, how deep the inner centres lie, and the radius of the ball they turn in. */
  doubleSkewb: { hole: 0.33, depth: 0.7, reach: 0.85 },
  /** `leaf` 1: the leaves' circles run from corner to corner of the centre, as the photos show. */
  maple: { hole: 0.08, leaf: 1 },
  compy: { off: 0.352, r: 0.77, chamfer: 0.067, border: 0.041 },
  unicorn: { cut: 0.47, off: 0.565, border: 0.039 },
  octoStar: { cut: 0.4142, border: 0.034 },
  pentacle: { r: 0.982, border: 0.042 },
  /** The balls' middles lie at c(1, 1, 3), their radius is r. */
  fourCorner: { c: 0.68, r: 1.592, border: 0.051 },
  /** The same, and for the four plain corners c2(1, 1, 1) and r2. */
  fourCorners: { c: 0.68, r: 1.592, c2: 0.666, r2: 0.821, border: 0.05 },
} as const;
