/**
 * Constants of the XJ Tutt-Starminx. Change them here only. docs/xj-tutt-starminx.md says where each number comes from.
 *
 * Model units: the edge of the truncated icosahedron is 1.
 */



export const PUZZLE_INFO = {
  name: 'XJ Tutt-Starminx',
  sizeMm: '100',
  year: 2026,
} as const;

/** Distance of the hexagons from the centre (edge 1): sqrt(3)/12 · (9 + 3 sqrt 5) = 2.26728. */
export const HEX_DISTANCE = (Math.sqrt(3) * (9 + 3 * Math.sqrt(5))) / 12;
/** Distance of the pentagons from the centre (edge 1): 2.32744. */
export const PENT_DISTANCE = Math.sqrt(125 + 41 * Math.sqrt(5)) / Math.sqrt(40);

/**
 * Depth of the only cut family: the plane n·x = CUT below each of the 20 hexagons, 74.5 % of the way
 * out to it. It is the plane through the second ring of vertices around the hexagon, so it runs along a
 * long diagonal of each of the three neighbouring hexagons and a diagonal of each of the three
 * neighbouring pentagons. One number explains the three lines through every hexagon centre and the
 * five-pointed star on every pentagon; no other depth makes three lines meet in the hexagon centres.
 */
export const CUT = (HEX_DISTANCE * Math.sqrt(5)) / 3;

/** Millimetres to model units: the box says 10 x 10 x 10 cm, taken as the distance between opposite hexagons. */
export const MM = (2 * HEX_DISTANCE) / 100;
/** Model units to scene units. */
export const SCENE_SCALE = 0.65;

/**
 * The 32 colours, read from the photos (tools/tuttstarminx/scheme.py joins eight photos into one scheme; every
 * face is seen in at least one of them, so no place is a guess, only the exact shades are approximate).
 * Pentagons, in the order of FACES in ../megaminx/geometry: U F R BR BL L D DR DBR B DBL DL.
 */
export const PENT_COLORS: readonly string[] = [
  '#f7f7f5', // white (carries the XJ logo)
  '#1fb848', // green
  '#e23540', // red
  '#0f62d6', // blue
  '#ffee00', // yellow
  '#6a35cc', // violet
  '#c6c5cf', // grey (carries the designer's flower logo)
  '#f3e6c4', // cream
  '#ff62bb', // hot pink
  '#93cf12', // lime
  '#ff6a00', // orange
  '#abdcf3', // ice blue
];
/** Hexagons A1-A5, B1-B5, C1-C5, D1-D5. */
export const HEX_COLORS: readonly string[] = [
  '#ffa40c', '#0a35c6', '#8f1022', '#068858', '#9c3fa8', // orange, dark blue, dark red, sea green, purple
  '#bb3b28', '#00cbbb', '#9175dd', '#80502f', '#14a3cf', // brick, turquoise, lavender, brown, cyan
  '#e01674', '#ffcd05', '#5a97f0', '#0a84a2', '#d5e2d9', // magenta, amber, periwinkle, teal, pale green
  '#d0b0ea', '#98ecd9', '#fbb6e0', '#fb9d72', '#0b9cf0', // lilac, mint, pink, salmon, sky blue
];

export const LOOK = {
  bodyColor: '#131315',
  /** Space between neighbouring pieces. */
  gapMm: 0.3,
  /** Bevel of the plastic along the cuts on the outer faces, along the solid's own edges, and inside. */
  bevelOuterMm: 0.45,
  bevelInnerMm: 0.12,
  edgeRoundMm: 0.6,
  /** Black from a cut line to the sticker. */
  stickerMarginMm: 1.1,
  stickerRadiusMm: 0.35,
  stickerLiftMm: 0.05,
} as const;

export const TIMING = {
  moveMs: 420,
  scrambleMs: 120,
} as const;


