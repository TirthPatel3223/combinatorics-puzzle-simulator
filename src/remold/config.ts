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

  // ------------------------------------------------------------------ the 34 Skewb and Dino cubes (cubes.ts, cubes2.ts)
  // Three ways to a number, named in the notes:
  // fitted   tools/remold/tune.py laid the final meshes over photos and moved one size at a time while the camera was fitted again;
  // by eye   set from the photos and only checked with the layover of docs/remold-cubes.md;
  // follows  the mechanism allows no other value.
  // `border` is the distance from a sticker's edge to the edge of its piece, the same on every side. Fitted unless a note says otherwise.
  // Cuts square to a line between corners are given as x + y + z on them: 0 runs through the middle, 1 through three corners of the cube.
  qiyiSkewb: { border: 0.069 },
  /** The coloured frames: `line` is their width, `more` how much less the centres keep from the cuts. All three measured on faces straightened from two photos: tune.py wanders on lines this thin. */
  dimensionSkewb: { border: 0.087, line: 0.094, more: 0.034 },
  /** Fitted (0.529). */
  masterSkewb: { cut: 0.53, border: 0.046 },
  /** The deep cuts, fitted (0.346), and the shallow ones: the fit gave 1.04, but 1 follows, as the photos show them running through three corners. */
  dinoSkewb: { cut: 0.35, dino: 1, border: 0.038 },
  /** Fitted for each half by itself: tips 1.444 and 1.497, inner cuts 0.462 and 0.503. The two are taken as alike, at the mean. */
  masterF: { tip: 1.47, cut: 0.48, border: 0.038 },
  /** How far the cuts miss the middle. The fit gave 0.397; the square root of 2 less 1 leads them through the corners of the cube, as the X on the photos asks. */
  xSkewb: { off: 0.4142, border: 0.06 },
  /** Half sizes of the box: x and y are the unit, z by eye. */
  gridSkewb: { x: 1, y: 1, z: 0.47, border: 0.063 },
  /** How much the cube is squashed along its diagonal (its height there is divided by 1 + 3 `squash`), by eye. */
  squished: { squash: 0.5, border: 0.057 },
  /** The same outer body, and half the side of the small cube inside, fitted. */
  nested: { squash: 0.5, inner: 0.58, border: 0.052 },
  /**
   * The grown corners: the `slope` of their triangles, how far out their end panels lie and how these `lean`, all fitted. `more` is how much
   * less the centres keep from the cut, `rise` how much more the slopes keep: with less, their stickers came past the cut. */
  phoenix: { slope: 0.92, reach: 2.11, lean: -0.41, border: 0.092, more: 0.048, rise: 0.02 },
  /** Radius of the balls that the faces are part of, fitted; also for the two pillowed Dinos. */
  rhombohedron: { r: 3.35, border: 0.062 },
  /** By eye. */
  mf8Dino: { border: 0.05 },
  pillowDino: { r: 2.9, border: 0.058 },
  /** Radius (the fit gave 3.2, the other pillowed Dino 2.9), half the width of the holes by eye, and where the stickers begin round them, fitted. */
  voidDino: { r: 3, hole: 0.12, ring: 0.21, border: 0.05 },
  /** Radius and half height by eye. */
  dinoCylinder: { r: 1, half: 1, border: 0.062 },
  /** Where on a face the corners' squares begin, from its middle; by eye: a third makes the parts of an edge equal. */
  redi: { cut: 0.33, border: 0.034 },
  /**
   * Fitted on three photos together (tools/remold/barrelfit.py). The cuts are the Dino Cube's planes, bent up into a collar round
   * each corner at the distance `bend` from its axis; `flare` is how fast the collar opens, l = bend + flare u² at the height u over the plane.
   * The barrel's radius and half height lie a little under 1, where four planes meet: so the corners end in narrow necks
   * round a small hole, and no scraps are cut off between the edges. `core` is how far the core's tips reach towards the holes, by eye. */
  barrelRedi: { r: 0.965, half: 0.977, bend: 0.9435, flare: 1, core: 0.945 },
  /** Balls round the cube's corners. The root of 2 follows: they meet in the middles of the faces. The holes there by eye. */
  petals: { r: 1.4142, hole: 0.05 },
  /** The balls' middles lie at this times the corner, their radius takes them through the three corners beside it. By eye, and fitted for the Rex Cube. */
  superIvy: { center: 1.18 },
  rex: { center: 2.69, border: 0.042 },
  /** Radius of the balls round the four corners, and the frames as on the Dimension Skewb; measured on faces straightened from the one photo there is. */
  dimensionIvy: { r: 1.95, border: 0.1, line: 0.105, more: 0.04 },
  /** Three balls round every corner, read off the photos: 2 less the root of 2, 1, and the root of 2. */
  redCotton: { radii: [0.586, 1, 1.4142] },
  /** The wavy cut where it crosses a face: points read off faces straightened from photos. */
  evgeniyCurvy: { points: [[0.135, 0.135], [-0.03, 0.31], [-0.12, 0.46], [-0.16, 0.57], [-0.37, 0.63], [-0.46, 0.82], [-0.47, 0.95], [-0.47, 1.02]], border: 0.045 },
  /** Radius of the ring's groove and of the tunnel, fitted. */
  bubbleSkewb: { ring: 0.643, hole: 0.495, border: 0.035 },
  domino: { border: 0.049 },
  /** The window's half diagonal and how deep the inner centres lie, by eye; the ball that the inner Skewb turns in shows on no photo and is a guess. */
  doubleSkewb: { hole: 0.33, depth: 0.7, reach: 0.85 },
  /** The hole in the middle by eye. `leaf` 1: the leaves' circles run from corner to corner of the centre, as the photos show. */
  maple: { hole: 0.08, leaf: 1 },
  /** Fitted: x + y + z on the corners' cuts less 1, the radius of the discs, and how much is cut off the cube's edges. */
  compy: { off: 0.352, r: 0.77, chamfer: 0.067, border: 0.041 },
  /** Fitted: the height of the 3x3x3's cuts, and the four corners' as on the Circle Compy Cube. */
  unicorn: { cut: 0.47, off: 0.565, border: 0.039 },
  /** The root of 2 less 1 follows: only a regular star lets a layer stop after 45°. */
  octoStar: { cut: 0.4142, border: 0.034 },
  /** Radius of the discs, fitted. The layers' cuts follow: they lie on the lines of the star. */
  pentacle: { r: 0.982, border: 0.042 },
  /** Fitted: the balls' middles lie at c(1, 1, 3) and the like, their radius is r. */
  fourCorner: { c: 0.68, r: 1.592, border: 0.051 },
  /** c and r as above (its own fit gave 0.675 and 1.594); for the four plain corners c2(1, 1, 1) and r2, fitted. */
  fourCorners: { c: 0.68, r: 1.592, c2: 0.666, r2: 0.821, border: 0.05 },
  /** How far the squares lie from the middle; the hexagons lie at 1. All edges are alike: two photos give 1.149 and 1.147, and 2/√3 is 1.155. */
  tetrakaidecahedron: { square: 2 / Math.sqrt(3), border: 0.06 },
} as const;
