/**
 * The algorithms that scramble the cuboids of docs/super-cuboids.md, puzzle by puzzle.
 *
 * All of them were found by search (tools/super-cuboids/algs.gen.ts) and start and end where every layer can turn, so any of them can
 * follow any other. `fine` ones move a few pieces of one or two kinds, most of them three pieces in a ring: they reach what turns of
 * whole layers leave together. `wide` ones move a big part of the puzzle and carry pieces between the ends, the arms and the circles.
 * The scrambler also plays them turned to other sides, where the puzzle looks the same from there, and backwards.
 */

export interface ScrambleRecipe {
  readonly fine: readonly string[];
  readonly wide: readonly string[];
  /** How many algorithms to play. Measured in tests/cuboids/superScramble.test.ts. */
  readonly rounds: number;
  /**
   * The last stage. `outline`: jumble it, as far from its solved outline as the walk gets. `circles`: the outline never changes, but the
   * circle pieces get spread over all faces, which jams them. `turns`: nothing ever sticks out or jams, so plain turns.
   */
  readonly finish: 'outline' | 'circles' | 'turns';
  /** The algorithms may leave another shape behind, as long as every layer can turn. */
  readonly anyShape?: boolean;
  /** Layers that have to stay free on the way through the last stage. */
  readonly minFree?: number;
}

export const SCRAMBLE_RECIPES: Readonly<Record<string, ScrambleRecipe>> = {
  // ------------------------------------------------------------------------------------ outline never changes
  '3x3x4-cubic': {
    fine: [
      "U R2 U' L2 U R2 U' L2", // three outer corners
      "2U' B2 2U L2 2U' B2 2U L2", // three outer and three inner corners
      "R2 U' 2U R2 2U' U", // inner corners and edges
      'B2 U2 B2 L2 B2 U2 B2 L2', // three outer edges
      'F2 L2 F2 2D2 F2 L2 F2 2D2', // outer and inner edges
    ],
    wide: ['2D2 L2 2U2 L2 2D2 R2', "L2 U2 L2", "B2 F2 U' B2 F2 D"],
    rounds: 12,
    finish: 'turns',
  },
  '3x3x3-super': {
    fine: [
      "U B2 U' F2 U B2 U' F2", // three corners
      "L B L' F2 L B' L' F2", // three corners with their circle pieces
      'F2 L2 F2 D2 F2 L2 F2 D2', // three edges
      "R2 D R2 B2 R2 D' R2 B2", // corners and edges
      'D2 F2 D2 L2 D2 F2 D2 L2', // six circle corners and three edges
    ],
    wide: ["L' R' B2 F2 R L F2 B2", "B2 L R B2 R' L'", 'R2 F2 R2', "R F B R2 B' F' R'", "L B' F' L2 F B L'"],
    rounds: 12,
    finish: 'circles',
    minFree: 3,
  },
  '3x3x4-super': {
    fine: [
      "U R2 U' L2 U R2 U' L2", // three corners, the circles stay
      "2U R2 2U' L2 2U R2 2U' L2", // outer and inner corners
      '2U2 B2 2U2 L2 2U2 B2 2U2 L2', // the circle pieces of the corners
      'B2 U2 B2 L2 B2 U2 B2 L2', // three edges
      'F2 L2 F2 2D2 F2 L2 F2 2D2', // outer and inner edges
      "D 2D' F2 2D D' F2", // the two layers in the middle
    ],
    wide: ["L2 B2 F2 R2 F2 B2", 'L2 B2 L2 D2', "2U' B2 2U", '2D2 L2 R2 2U2 R2 L2', "R2 B2 F2 D L2 B2 F2"],
    rounds: 14,
    finish: 'turns',
  },
  '3x3x4-super-01': {
    fine: [
      "D B2 D' F2 D B2 D' F2", // three corners
      "U R2 U' L2 U R2 U' L2", // three corners with their circle pieces
      '2D2 B2 2D2 R2 2D2 B2 2D2 R2', // six circle pieces
      'L2 D2 L2 B2 L2 D2 L2 B2', // three edges
      'B2 U2 B2 L2 B2 U2 B2 L2', // three edges with their circle pieces
      "D 2D' F2 2D D' F2", // the two layers in the middle
    ],
    wide: ['L2 U2 L2', "L2 R2 U' L2 D2 R2 D2", '2D2 L2 R2 2U2 R2 L2', "B2 D' B2 U"],
    rounds: 14,
    finish: 'turns',
  },
  // ------------------------------------------------------------------------------------ WitEden, shape-shifting
  '2x2x4-super': {
    fine: [
      "U B2 U' F2 U B2 U' F2", // three caps
      "2U' R2 2U L2 2U' R2 2U L2", // three caps and three inner pieces
      "L2 U' 2U L2 2U' U", // inner pieces only
      "L' B' 2U B2 2U' B L B2", // the same with quarter turns
      '2U2 U2 L2 U2 2U2 L2', // six inner pieces
    ],
    wide: ['F2 U2 F2 U2', "R2 U' R2", "D L2 D' L2"],
    rounds: 9,
    finish: 'outline',
    minFree: 4,
  },
  '3x3x5-super-i': {
    fine: [
      'L2 D2 R2 B2 F2 R2 D2 L2 F2 B2', // two pairs of end edges
      '2D2 B2 2D2 R2 2D2 B2 2D2 R2', // six inner corners
      '2U2 B2 2U2 L2 2U2 B2 2U2 L2', // the circle
      'B2 2D2 B2 L2 R2 B2 2D2 B2 R2 L2', // edges of three layers
      'F2 2U2 F2 L2 R2 F2 2U2 F2 R2 L2',
    ],
    wide: ['R2 L2 2D2 L2 R2', 'R2 2D2 L2 2D2 R2', 'D2 F2 B2 D2 B2 F2', '2U2 2D2 R2 L2 2D2 2U2 L2 R2', '2D2 L2 B2 L2 R2 B2 L2 2D2 R2 L2'],
    rounds: 12,
    finish: 'outline',
    minFree: 4,
  },
  '3x3x5-super-ii': {
    fine: [
      "R2 F2 R2 2D D' R2 F2 R2 D 2D'", // white corners and edges
      "R2 2D' F2 D' 2D F2 2D R2 2D' D", // the same and circle pieces
      "R2 U' 2U R2 2U' U", // the middle layer
      'U2 R2 U2 B2 U2 R2 U2 B2', // six corners of the middle layer
      'L2 D2 R2 B2 F2 R2 D2 L2 F2 B2', // two pairs of end edges
      "L2 2D L2 U' 2D' L2 U L2", // end, circle and white layer
    ],
    wide: ['F2 2D2 D2 F2', 'R2 L2 U2 L2 R2', 'R2 L2 D2 L2 R2', "D 2D' F2 2D D' F2", '2U2 U2 L2 U2 2U2 L2'],
    rounds: 12,
    finish: 'outline',
    minFree: 4,
  },
  '3x3x5-super-00': {
    fine: [
      "F2 L2 F2 2U' U F2 L2 F2 U' 2U", // the layer under the white end
      "2U U' R2 U 2U' R2",
      "L2 B2 L2 D' 2D L2 B2 L2 2D' D", // the middle layer
      "R2 2D' D R2 D' 2D",
      'B2 D2 F2 L2 R2 F2 D2 B2 R2 L2', // edges of the two ends
      "R2 U R2 D+' U' R2 D+ R2", // a corner and an edge of the white end, by way of the yellow one
    ],
    wide: ["B2 2U' B2 D 2U B2 D' B2", 'L2 R2 L2 B2 R2 L2 B2 L2', '2U2 F2 L2 B2 F2 L2 F2 2U2 F2 B2', 'R2 L2 D+2 L2 R2', 'B2 F2 D2 F2 B2'],
    rounds: 13,
    finish: 'outline',
    minFree: 5,
  },
  '3x3x5-super-01': {
    fine: [
      "F2 L2 F2 2U' U F2 L2 F2 U' 2U",
      "2U U' R2 U 2U' R2",
      "L2 B2 L2 D' 2D L2 B2 L2 2D' D",
      'D2 L2 D2 B2 D2 L2 D2 B2', // six corners of the middle layer
      'B2 D2 F2 L2 R2 F2 D2 B2 R2 L2', // edges and circle pieces of the two ends
      'R2 2D2 R2 F2 B2 R2 2D2 R2 B2 F2',
    ],
    wide: ['L2 D2 L2 D2 L2', 'L2 D+2 L2 D+2 L2', 'B2 2U2 U2 F2 2U2 B2 F2 U2', 'R2 L2 D+2 L2 R2', 'B2 F2 D2 F2 B2'],
    rounds: 13,
    finish: 'outline',
    minFree: 5,
  },
  '3x3x6-super': {
    fine: [
      "L2 2U U' L2 U 2U'", // corners and edges of one layer
      "L2 2U' 3U L2 3U' 2U", // of the next one
      'L2 2U2 U2 L2 U2 2U2',
      '2U2 3U2 L2 3U2 2U2 L2',
      'B2 F2 U2 F2 B2', // edges of the white end
    ],
    wide: ["F B 2D2 B' F' 2D2", "R' L' 2D2 L R", "B' F' 3U2 F B", "B' F' L2 B2 L2 F B", 'U2 L2 R2 2U2 L2 U2 2U2 R2', 'F2 B2 D2 B2 F2', 'B2 F2 D+2 F2 B2'],
    rounds: 13,
    finish: 'outline',
    minFree: 3,
  },
  // ------------------------------------------------------------------------------------ Calvin's
  '3x3x5-super-cuboid': {
    fine: [
      "L F L' B2 L F' L' B2", // core corners with what lies on them
      '2U2 B2 2U2 L2 2U2 B2 2U2 L2', // core edges
      "U' R2 U L2 U' R2 U L2", // cap corners
      'R2 F2 R2 D2 R2 F2 R2 D2', // cap edges
      "2D Bo' 2D' F2 2D Bo 2D' F2", // circle corners
      '2D2 F2 2D2 Lo2 2D2 F2 2D2 Lo2', // circle edges
      "2U Ro' 2U' Ro", // two circles
    ],
    wide: ['L2 D2 L2 D2 L2', 'L2 Bo2 Lo2', '2U U2 2U', "F B' Ro2 B F'", "B F U2 F' B'", 'U L2 U L2 U'],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  '3x3x4-super-icube': {
    fine: [
      "B R B' L B R' B' L'", // core corners
      '2U2 B2 2U2 L2 2U2 B2 2U2 L2', // core edges
      "D Bo' D' F2 D Bo D' F2", // circle corners
      'D2 F2 D2 Lo2 D2 F2 D2 Lo2', // circle edges
      "D Ro2 D' B D Ro2 D' B'",
      "2U Ro' 2U' Ro", // two circles
    ],
    wide: ["L Fo2 L2 Fo2 L'", 'L2 U2 L2 U2 L2', "F' U2 B U2 F", "F B' Ro2 B F'", "B F' U2 F B'"],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  '3x3x5-super-semi': {
    fine: [
      "L' 2U L B L' 2U' L B'", // core corners and edges
      "2D R2 2D' L 2D R2 2D' L'", // core corners
      "U' R2 U L2 U' R2 U L2", // cap corners
      'F2 U2 F2 R2 F2 U2 F2 R2', // cap edges
      "R U R' 2D' R U' R' 2D", // circle corners
      "2D Ro 2D' Fo 2D Ro' 2D' Fo'", // both circles
      "L' U' L B2 L' U L B2",
    ],
    // Its whole pieces hold the circles, and no short algorithm was found that moves the core and gets back into shape.
    anyShape: true,
    wide: ["R' B2 F L2 F' B2 R", "2D' L' R' F2 R L 2D", "B' F' Ro2 F B", "F B' D2 B F'", "2U F2 U' 2D' F2 U F2 2U' F2 2D"],
    rounds: 15,
    finish: 'outline',
    minFree: 4,
  },
  '3x3x5-super-l-cube': {
    fine: [
      "2U' F 2U 2R 2U' F' 2U 2R'", // core corners and edges
      "B' L2 B 2R' B' L2 B 2R", // core corners
      "F' D2 F U2 F' D2 F U2", // cap corners
      "D F D' R D F' D' R'", // cap corners and edges
      "Bo' L2 Bo 2R2 Bo' L2 Bo 2R2", // circle corners
      "L Fo L' D L Fo' L' D'", // circle corners and edges
      "B' R' B R",
    ],
    wide: ["L Fo2 L2 Fo2 L'", 'D2 R2 D2 R2 D2', 'D2 Lo2 D2 Lo2 D2', '2U2 R2 2U2 R2 2U2', 'F2 B2 U2 B2 F2'],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  '3x3x5-super-t-cube': {
    fine: [
      'U2 B2 U2 2L2 U2 B2 U2 2L2', // core edges
      "2D2 B' 2D2 F' 2D2 B 2D2 F", // core corners and edges
      "Bo' 2L2 Bo 2R2 Bo' 2L2 Bo 2R2", // circle corners
      '2D2 Bo2 2D2 2R2 2D2 Bo2 2D2 2R2', // circle edges
      "F D2 F' U2 F D2 F' U2", // cap corners
      'F2 L2 F2 U2 F2 L2 F2 U2', // cap edges
      "U2 L' U2 L",
    ],
    wide: ['2L2 Uo2 2L2 Uo2 2L2', '2L2 2D2 2L2 2D2 2L2', "F' Uo2 B Uo2 F", "2R' 2L D2 2L' 2R", "L2 D2 L'"],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  '3x3x5-super-trio': {
    fine: [
      "F' L F R2 F' L' F R2", // cap corners
      "D 2R D' B2 D 2R' D' B2", // cap corners and edges
      "L B L' F' L B' L' F", // circle corners
      "L Fo L' D L Fo' L' D'", // circle corners and edges
      "2U' Fo' 2U Lo' 2U' Fo 2U Lo", // two circles
      "2U R' 2U' R", // two caps
    ],
    wide: ['2U2 Fo2 R2 D2 R2 Fo2 2U2', 'F2 2B2 U2 2B2 F2', "D2 2U' R2 2U D2", "R' 2U Do2 R 2U'", "2B2 F Do2 F' 2B2"],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  '3x3x5-super-crossoid': {
    fine: [
      "2R' 2U' 2R 2D2 2R' 2U 2R 2D2", // core corners
      '2U2 B2 2U2 2L2 2U2 B2 2U2 2L2', // core edges
      "F' 2D2 F U2 F' 2D2 F U2", // cap corners
      '2D2 F2 2D2 L2 2D2 F2 2D2 L2', // cap edges
      "Bo' 2L2 Bo 2R2 Bo' 2L2 Bo 2R2", // circle corners
      '2D2 Bo2 2D2 2R2 2D2 Bo2 2D2 2R2', // circle edges
      "2L2 Fo 2L2 B 2L2 Fo' 2L2 B'",
    ],
    wide: ["B2 Bo' B'", "2R 2L' U2 2L 2R'", "2L' 2R Fo2 2R' 2L", "2R' 2L D2 2L' 2R", '2U U2 2U', '2L2 F2 2L2 F2 2L2', '2U2 Fo2 2U2 Fo2 2U2'],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  '3x3x5-super-temple': {
    fine: [
      "2U' 2L 2U 2R' 2U' 2L' 2U 2R", // core corners
      '2B2 2R2 2B2 2D2 2B2 2R2 2B2 2D2', // core edges
      "2D B' 2D' F2 2D B 2D' F2", // cap corners
      '2D2 F2 2D2 L2 2D2 F2 2D2 L2', // cap edges
      "2R Fo 2R' D' Fo' 2R' D 2R", // cap and circle
      "2U R' 2U' R", // two caps
    ],
    wide: ["2D Fo 2L2 Fo' 2D'", '2L2 Fo2 2L2 Fo2 2L2', '2U2 Fo2 2U2 Fo2 2U2', "2R' 2L D2 2L' 2R", '2L2 2R2 B2 2R2 2L2', "2L' 2R Fo2 2R' 2L"],
    rounds: 15,
    finish: 'outline',
    minFree: 6,
  },
  // ------------------------------------------------------------------------------------ TomZ
  '4x4x6-super': {
    fine: [
      "U R2 U' L2 U R2 U' L2", // three corners
      "D 2F2 D' B2 D 2F2 D' B2", // corners and end edges
      "U 2U' L2 2U U' L2", // corners and side edges next to the ends
      '2U2 L2 2U2 F2 2U2 L2 2U2 F2', // side edges and centres
      "F2 L2 F2 3D' 2D F2 L2 F2 2D' 3D", // the layers in the middle
      "R2 2R2 2D 3D' 2R2 R2 3D 2D'", // centres of the sides
      "2L2 L2 D' L2 2L2 D", // centres of the ends
      "F' 2L' F R2 F' 2L F R2", // corners, edges and centres round the corner
    ],
    wide: ["U' D' 2R2 L2 D U L2 2R2", "L2 2L2 2D D' 2L2 L2 D 2D'", 'L2 U2 2U2 L2 2U2 U2', "D 2B2 D' 2F2 D 2B2 D' 2F2", 'R2 U2 R2'],
    rounds: 16,
    finish: 'outline',
    minFree: 6,
  },
};

/** Two editions of the same mechanism. */
export const recipeFor = (id: string): ScrambleRecipe | undefined => SCRAMBLE_RECIPES[id === '3x3x3-super-00' ? '3x3x3-super' : id];
