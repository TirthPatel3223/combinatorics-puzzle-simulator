/** Big bandaged cubes, 4×4×4 to 6×6×6. All six faces are read off photos, except where docs/bandaged.md says otherwise. */

import { CUBE_VIEWS, FACE_NAME, type FaceId, type GridOptions, NORMAL, beyond, cubeGrips, even, gridPieces } from '../grids';
import type { Grip, Half, Look } from '../spec';
import { BLUE, type Draft, GREEN, ORANGE, RED, STICKERS, TILES, WHITE, YELLOW } from './common';

interface Big {
  readonly n: number;
  readonly name: string;
  readonly about: string;
  readonly tiles?: GridOptions['tiles'];
  readonly blocks?: GridOptions['blocks'];
  /** In the order U R F D L B. */
  readonly colors: readonly string[];
  readonly look?: Look;
  readonly grips?: readonly Grip[];
  readonly example: string;
  /** How thick the outer layers are, where an inner layer is 1: on the real 5×5×5 and 6×6×6 the corners and edges are bigger. */
  readonly outer?: number;
}

function big({ n, name, about, tiles, blocks, colors, look = TILES, grips = cubeGrips(n), example, outer = 1 }: Big): Draft {
  // The cuts stay one cubie apart; only the outside moves out, so the turns are the same.
  const s = even(n).map((x, i) => (i === 0 || i === n ? Math.sign(x) * (n / 2 - 1 + outer) : x));
  return {
    name, kind: `Bandaged ${n}×${n}×${n}`, about, colors, look, views: CUBE_VIEWS,
    pieces: gridPieces({ at: [s, s, s], tiles, blocks }),
    grips, meta: `${n}×${n}×${n}`, example,
  };
}

/** The turns of a 6×6×6: those of every cube, and the third layer from each side, alone and with the two outside it. */
function grips6(): Grip[] {
  const faces: readonly FaceId[] = ['R', 'L', 'U', 'D', 'F', 'B'];
  const inward = (f: FaceId) => NORMAL[f].map((x) => -x) as unknown as Half[0];
  return [
    ...cubeGrips(6),
    ...faces.map((f): Grip => ({ name: `3${f}`, label: `third layer from the ${FACE_NAME[f]}`, group: 'Inner layers', axis: NORMAL[f], degrees: 90, region: [beyond(f, 0), [inward(f), -1]] })),
    ...faces.map((f): Grip => ({ name: `3${f}w`, label: `three ${FACE_NAME[f]} layers`, group: 'Three layers at once', axis: NORMAL[f], degrees: 90, region: [beyond(f, 0)], rank: -2 })),
  ];
}

export const master6 = () => big({
  n: 6, name: 'Calvin\'s Master 6×6×6 AI Bandage Cube',
  about: 'A 6×6×6 with every other corner grown into a solid 3×3×3 block, so it looks half 2×2×2 and half 6×6×6.',
  blocks: [[[3, 3, 3], [5, 5, 5]], [[0, 3, 0], [2, 5, 2]], [[0, 0, 3], [2, 2, 5]], [[3, 0, 0], [5, 2, 2]]],
  colors: ['#f4f4f1', '#1b8f3e', '#f0682a', '#f3d51c', '#c9202f', '#1d5fc4'],
  // The plates fill more of each cubie here than on the smaller Calvin cubes (measured on the photos).
  look: { ...TILES, border: 0.085, corner: 0.16, radius: 0.12 },
  grips: grips6(),
  outer: 1.2,
  example: "3Rw 3Uw 3Rw'",
});

export const burr5 = () => big({
  n: 5, name: "Calvin's Burr-Cube-5",
  about: 'A 5×5×5 bandaged with 1×1×2 and 1×1×3 bars, laid in rings on two faces and brickwise on the other four. The same puzzle as the Wall5 Cube, sold in another of its positions.',
  tiles: {
    U: 'abbbc ddeff ghhhi jjkll mnnno', D: 'abbbc ddeff ghhhi jjkll mnnno',
    F: 'abbbc adefc gdefh idefj ikkkj', B: 'abbbc adefc gdefh idefj ikkkj',
    R: 'abcde afcge hfigj kflgm knlom', L: 'abcde afcge hfigj kflgm knlom',
  },
  colors: [RED, BLUE, YELLOW, ORANGE, GREEN, WHITE],
  // Thick plates that stand proud of the cubies, as on the photos; no taller, so that the black stays visible between them.
  look: { ...TILES, border: 0.12, lift: 0.08 },
  outer: 1.12,
  example: "2F 2B R",
});

export const wall4 = () => big({
  n: 4, name: 'CubeTwist Bandaged 4×4 (Wall Cube)',
  about: 'A 4×4×4 walled up all round with 1×1×2 bricks. Sold with its bricks in two positions, as the Wall Cube and as the Burr Cube.',
  tiles: {
    U: 'abbc addc effg ehhg', R: 'aabb cdde ffgg hiij', F: 'abbc ddee fggh iijj',
    D: 'aabb cdef cdef gghh', L: 'aabb cdde ffgg hiij', B: 'abbc ddee fggh iijj',
  },
  colors: [WHITE, RED, GREEN, YELLOW, ORANGE, BLUE],
  // CubeTwist's plates reach nearer the cuts than Calvin's (measured on the photos).
  look: { ...TILES, border: 0.095 },
  example: "U 2D F",
});

/** The CubeTwist patterns that play like cuboids, after the museum's codes. */
const BARS = 'abcd abcd efgh efgh';
const LOOSE = 'abcd efgh ijkl mnop';
const SPLIT = 'abbc deef ghhi jkkl';
const WHOLE = 'abbc deef deef ghhi';
const HALVES = 'abbc abbc deef deef';
const ROWS = 'aabb ccdd eeff gghh';
const MIDDLE = 'abcd efgh efgh ijkl';
const CUBOID: readonly string[] = [RED, BLUE, YELLOW, ORANGE, GREEN, WHITE];
const cuboid = (code: string, like: string, about: string, tiles: GridOptions['tiles'], example: string) => () => big({
  n: 4, name: `CubeTwist Bandaged 4×4 (${code}, ${like})`, about, tiles, colors: CUBOID, look: STICKERS, example,
});

export const b234 = cuboid('B234', '2×3×4', 'A 4×4×4 bandaged so that its blocks stand in two, three and four rows, as the cubies of a 2×3×4 do. All its turns are quarter turns.', { U: HALVES, D: HALVES, R: ROWS, L: ROWS, F: SPLIT, B: SPLIT }, "R Uw");
export const b334 = cuboid('B334', '3×3×4', 'A 4×4×4 whose middle slices are glued both ways across, so that its blocks stand as the cubies of a 3×3×4 do. All its turns are quarter turns.', { U: WHOLE, D: WHOLE, R: SPLIT, L: SPLIT, F: SPLIT, B: SPLIT }, "R U R'");
export const b443a = cuboid('B443A', '3×4×4', 'A 4×4×4 whose two middle layers are glued into one, a ring of upright bars round its sides, as the cubies of a 3×4×4 stand.', { R: MIDDLE, L: MIDDLE, F: MIDDLE, B: MIDDLE }, "R U R'");
export const b244 = cuboid('B244', '2×4×4', 'A 4×4×4 made of 1×1×2 bars that all stand upright, two high, as the cubies of a 2×4×4 do.', { U: LOOSE, D: LOOSE, R: BARS, L: BARS, F: BARS, B: BARS }, "R Uw");

export const revenge3 = () => big({
  n: 4, name: 'CubeTwist Bandaged Revenge #3',
  about: 'A 4×4×4 of large blocks: eight 1×2×2 blocks at two ends and two pieces that wrap over the top and the bottom of the middle.',
  tiles: {
    U: 'abbc abbc dbbe dbbe', D: 'abbc abbc dbbe dbbe', F: 'abbc abbc deef deef', B: 'abbc abbc deef deef',
    R: 'aabb aabb ccdd ccdd', L: 'aabb aabb ccdd ccdd',
  },
  colors: [RED, WHITE, BLUE, ORANGE, YELLOW, GREEN],
  example: "R Uw",
});

export const dia4 = () => big({
  n: 4, name: "Calvin's Dia-Cube 4×4",
  about: "Evgeniy Grigoriev's 4×4×4 with the pattern of a smaller bandaged cube, the Bicube, on three faces round one corner, and a few bars across the cuts opposite it.",
  tiles: {
    U: 'lkji gfeh gfed cbba', F: 'lkkj giih gffe dcba', R: 'dhln cgkk bfjj aeim',
    D: 'abcd efgg hijj klmn', L: 'idda jgeb kgeb lhfc', B: 'abcd efgh ijkl mjkn',
  },
  colors: [WHITE, BLUE, RED, YELLOW, GREEN, ORANGE],
  // Thick plates (measured on the photos).
  look: { ...TILES, border: 0.155, lift: 0.08 },
  example: "L U L'",
});
