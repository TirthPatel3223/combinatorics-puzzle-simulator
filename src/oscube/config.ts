/**
 * Constants of the OS Cube (Ilya Osipov; black body, six colours of stickers, Calvin's Puzzle). Change them here only.
 * docs/os-cube.md says where each number comes from and which ones are estimates.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge. +y is up, +z is the front, +x is the right.
 */

export const PUZZLE_INFO = {
  name: 'OS Cube',
  sizeMm: 65,
} as const;

/** Model units to scene units. */
export const SCENE_SCALE = 1.04;

/**
 * The magnet at the end of each tile's rod, for the corner that is solved at (x, y, z): the pole it shows at the cut,
 * of the tiles on its x, y and z face. Four corners show ++- and four +--, as both video tutorials found.
 *
 * Read off a photo of the real cube (Twisty Puzzles museum 7945, picture 10): the colours say where every corner is,
 * and of the 450 layouts that lie flat when the colours are solved only two (and the same two with + and - swapped)
 * give the tiles that stand out there. This is one of the two; which one the real cube has is a guess.
 * tools/oscube/museum10.py does the search.
 */
export const POLES: Readonly<Record<string, readonly [1 | -1, 1 | -1, 1 | -1]>> = {
  '1,1,1': [-1, 1, 1],
  '1,1,-1': [1, 1, -1],
  '1,-1,1': [1, -1, -1],
  '1,-1,-1': [-1, -1, 1],
  '-1,1,1': [1, -1, -1],
  '-1,1,-1': [-1, 1, 1],
  '-1,-1,1': [-1, 1, -1],
  '-1,-1,-1': [1, -1, 1],
};

/**
 * After five shop photos (tools/oscube/fit.py). The real cube's frame is wider beside the cube's edges (0.142) than along the
 * cuts (0.074) and its edges rounder (0.085): here the tiles are centred, with about the same black on every side.
 */
export const SHAPE = {
  /** From the cube's edge to a tile, and from a cut to a tile. */
  outer: 0.108,
  inner: 0.084,
  /** Corners of a tile: three small ones, and a large one next to the face's centre. */
  tileRadius: 0.035,
  tileInnerRadius: 0.133,
  /** How far a tile stands out (tools/oscube/pop.py: 0.09 and 0.12 on two photos). */
  popOut: 0.09,
  /** A tile is as thick as its pocket is deep. Deeper than 0.096, the pockets of two faces would run into each other. */
  tileThickness: 0.092,
  /** Space round a tile in its pocket. */
  clearance: 0.012,
  tileBevel: 0.008,
  /** Rounding of the cube's edges, of the edges along the cuts, and of the edges that meet at the centre. */
  edgeRadius: 0.055,
  cutBevel: 0.018,
  innerRadius: 0.2,
  /** Half the space between two neighbouring corners. */
  gap: 0.0005,
  /** Radius of the dark ball in the middle. It reaches into the rounded inner ends of the corners, unseen, so that no light comes through the openings. */
  core: 0.19,
  /** Black rim of a tile round its sticker, the same on every side. */
  stickerMargin: 0.012,
  stickerLift: 0.0015,
} as const;

/** As in museum photo 9: orange up, blue front, yellow right (the usual scheme). Indexed by face: U D F B R L. */
export const FACE_COLORS: readonly string[] = ['#ff7a14', '#d3202f', '#1a5fd0', '#12a550', '#ffd21f', '#f4f4f1'];

export const LOOK = {
  bodyColor: '#131315',
  /** Marks on the tiles whose magnet shows its north pole. */
  poleColor: '#101012',
  poleRadius: 0.1,
} as const;

export const TIMING = {
  turnMs: 420,
  scrambleMoveMs: 220,
  /** The turn is over after this share of a move; the tiles jump between the two shares that follow. */
  turnShare: 0.8,
  popFrom: 0.62,
} as const;
