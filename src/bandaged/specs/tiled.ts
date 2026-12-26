/** Cubes whose cubies are held together by tiles or cast as blocks. The patterns are read off photos; see docs/bandaged.md for what is not on them. */

import { type Cell, CUBE_VIEWS, type FaceId, type GridOptions, cubeGrips, even, gridPieces } from '../grids';
import type { Look } from '../spec';
import { CALVIN, type Draft, SOLID, STICKERS, TILES } from './common';

interface Cube {
  readonly n: number;
  readonly name: string;
  readonly kind?: string;
  readonly about: string;
  readonly tiles?: GridOptions['tiles'];
  readonly blocks?: GridOptions['blocks'];
  readonly color?: (f: FaceId, c: Cell) => number;
  readonly colors?: readonly string[];
  readonly look?: Look;
  readonly views?: Draft['views'];
  readonly example?: string;
}

function cube({ n, name, kind = `Bandaged ${n}×${n}×${n}`, about, tiles, blocks, color, colors = CALVIN, look = TILES, views = CUBE_VIEWS, example }: Cube): Draft {
  const s = even(n);
  const pieces = gridPieces({ at: [s, s, s], tiles, blocks, color });
  return {
    name, kind, about, colors, look, views, pieces,
    grips: cubeGrips(n),
    meta: `${n}×${n}×${n}`,
    example: example ?? (n > 3 ? "Rw U' Rw'" : "(R U')3"),
  };
}

const photos = 'Its pattern is read off product photos.';

export const asymmetric2 = () => cube({
  n: 2, name: "Calvin's Bandaged 2×2 (AI Asymmetric)",
  about: 'A 2×2×2 with printed tiles that hold two pairs of corners together. The two bars run at right angles and do not touch.',
  tiles: { F: 'a. a.', L: '.a .a', D: '.. bb', B: '.. bb' },
});
export const latch2 = () => cube({
  n: 2, name: "Calvin's Bandaged 2×2 (AI Latch)",
  about: 'A 2×2×2 with printed tiles that hold two pairs of corners together. The two bars lie side by side and make up the bottom layer.',
  tiles: { F: '.. aa', D: 'aa bb', B: '.. bb' },
});
export const symmetric2 = () => cube({
  n: 2, name: "Calvin's Bandaged 2×2 (AI Symmetric)",
  about: 'A 2×2×2 with printed tiles that hold two pairs of corners together. The two bars run the same way at opposite edges of the cube.',
  tiles: { U: '.. aa', F: 'aa ..', D: '.. bb', B: '.. bb' },
});

export const maze300 = () => cube({
  n: 3, name: "Calvin's Bandaged 3×3 (Maze-300 Cube)",
  about: `A 3×3×3 with printed tiles that hold cubies together, so that only a turn or two is free at any time. ${photos}`,
  tiles: {
    U: 'AA. AA. ...', F: '..c ..c ff.', R: 'c.d c.d kkk', L: 'AA. AA. ...', B: 'dAA dAA ...',
  },
});

export const spiral3 = () => cube({
  n: 3, name: 'Evgeniy Bandaged 3×3 (Spiral Cube)',
  about: `Evgeniy Grigoriev's 3×3×3 with 1×1×2 bars that wind round its corners. Only the top turns at first. ${photos}`,
  tiles: { U: '... ..b aab', F: 'aa. cdd c..', R: 'bb. .gg ff.', L: '... ..c mmc' },
});

/** A ready pattern of the kit, by name. */
export const KIT: Readonly<Record<string, { readonly label: string; readonly tiles: GridOptions['tiles'] }>> = {
  block: { label: '2×2×2 block', tiles: { U: '... .aa .aa', F: '.aa .aa ...', R: 'aa. aa. ...' } },
  bar: { label: '1×1×3 bar', tiles: { U: '... ... aaa', F: 'aaa ... ...' } },
  bars: { label: 'Three bars', tiles: { U: '... ... aaa', F: 'aaa ... ...', R: '..b ..b ..b', B: 'b.. b.. b..', D: 'c.. c.. c..', L: '... ... ccc' } },
  spiral: { label: 'Spiral', tiles: { U: '... ..b aab', F: 'aa. cdd c..', R: 'bb. .gg ff.', L: '... ..c mmc' } },
  none: { label: 'Free 3×3×3', tiles: {} },
};
export const kit = (pattern?: string | null) => cube({
  n: 3, name: 'CubeTwist Bandaged 3×3 DIY Kit', kind: 'Bandaging kit',
  about: 'A bare 3×3×3 and a bag of coloured tiles from 1×1 to 3×3 that clip on in any pattern. The first two patterns are the ones on the shop\'s photo; pick one under Pattern.',
  tiles: (KIT[pattern ?? ''] ?? KIT.block).tiles,
  colors: ['#f4d413', '#f07818', '#14725a', '#f3f3f0', '#2343a6', '#d4202c'],
  look: { ...TILES, border: 0.1, corner: 0.08 },
});

const Z_COLORS = ['#f7df08', '#76c81e', '#cf0f24', '#f4f4f2', '#1d76d8', '#ff7a14'];
const z = (letter: string, about: string, blocks: readonly (readonly [Cell, Cell])[]) => cube({ n: 3, name: `Z Bandaged Cube 3×3 ${letter}`, about, blocks, colors: Z_COLORS, look: SOLID });
export const zA = () => z('A', 'A stickerless 3×3×3 with one solid 2×2×2 block. Three faces can turn at first, and the block can never leave its corner without all of them.', [[[0, 1, 1], [1, 2, 2]]]);
/** Three-fold about the free corner; the bottom centre is the only other single piece. */
export const zB = () => z('B', 'A stickerless 3×3×3 cast as twelve 1×1×2 blocks round one free corner and one free centre.', [
  [[0, 2, 0], [1, 2, 0]], [[0, 1, 0], [1, 1, 0]], [[0, 0, 0], [1, 0, 0]],
  [[0, 2, 1], [0, 2, 2]], [[1, 2, 1], [1, 2, 2]], [[2, 2, 1], [2, 2, 2]], [[0, 1, 1], [0, 1, 2]], [[0, 0, 1], [0, 0, 2]],
  [[1, 0, 2], [1, 1, 2]], [[2, 0, 2], [2, 1, 2]], [[2, 0, 1], [2, 1, 1]], [[2, 0, 0], [2, 1, 0]],
]);
export const zC = () => z('C', 'A stickerless 3×3×3 with three solid 2×2×1 blocks, one on each face round a corner.', [
  [[0, 2, 0], [1, 2, 1]], [[0, 0, 2], [1, 1, 2]], [[2, 0, 0], [2, 1, 1]],
]);

export const challenger = () => cube({
  n: 4, name: "Calvin's Bandaged 4×4 Challenger",
  about: 'A 4×4×4 whose upper half is four 2×2×2 blocks and whose lower half is loose.',
  tiles: { U: 'aabb aabb ccdd ccdd', F: 'ccdd ccdd .... ....', R: 'ddbb ddbb .... ....', L: 'aacc aacc .... ....', B: 'bbaa bbaa .... ....' },
  colors: ['#f98a14', '#3cb0e6', '#f3f3f0', '#c9202f', '#1c9c66', '#f6d51f'],
});

export const bricks4 = () => cube({
  n: 4, name: 'Evgeniy Bandaged 4×4 (Bricks Cube)',
  about: `Evgeniy Grigoriev's 4×4×4 walled up with bricks of up to 2×2×3. Only the cut through the middle turns at first. ${photos}`,
  tiles: {
    U: 'a..d aeed aeed .ee.', F: '.ii. .... o..r o..r', R: '.vvv .vvv xxx. xxx.', L: 'aaa. aaa. .ooo .ooo', B: 'd..a d..a ..qq pp..', D: 'o..r o..r o..r ....',
  },
});

/** All six faces are on the two photos. */
export const fence4 = () => cube({
  n: 4, name: 'Evgeniy Bandaged 4×4 (Fence Cube)',
  about: "Evgeniy Grigoriev's 4×4×4 fenced in by 1×1×3 bars. Two outer layers turn at first.",
  tiles: {
    U: '.aaa .bbb .ccc .ddd', F: 'addd accc abbb eee.', R: '.... .aab .ccb ...b', L: '...a .bba .cca ....', B: 'eeea fbbb fccc fddd', D: 'eee. fff. ggg. hhh.',
  },
  colors: ['#f2622a', '#0b84d6', '#f3f3f0', '#c9202f', '#1c9c66', '#f5a118'],
});

export const spiral4 = () => cube({
  n: 4, name: 'Evgeniy Bandaged 4×4 (Spiral Cube)',
  about: `Evgeniy Grigoriev's 4×4×4 with 1×1×2 bars that wind round its corners. ${photos}`,
  tiles: { U: '..c. eecf .hhf iijj', F: 'iijj k... k... ....', R: '.vvw ...w ...x ...x', L: 'a.c. adck .dfk ggf.' },
});

const AI_BLOCKS: readonly (readonly [Cell, Cell])[] = [[[2, 2, 2], [3, 3, 3]], [[0, 2, 0], [1, 3, 1]], [[0, 0, 2], [1, 1, 3]], [[2, 0, 0], [3, 1, 1]]];
export const aiCube = () => cube({
  n: 4, name: 'WitEden AI Bandaged Cube',
  about: 'WitEden\'s 4×4×4 with every other corner grown into a solid 2×2×2 block, so it looks half 2×2×2 and half 4×4×4.',
  blocks: AI_BLOCKS,
  colors: ['#f4f4f1', '#1b8f3e', '#f0682a', '#f3d51c', '#c9202f', '#1d5fc4'],
  look: { ...STICKERS, border: 0.09, corner: 0.16, radius: 0.09 },
});

export const spiral5 = () => cube({
  n: 5, name: 'Evgeniy Bandaged 5×5 (Spiral Cube)',
  about: `Evgeniy Grigoriev's 5×5×5 with three faces of 1×1×2 bars that wind round a corner. Only the front turns at first. ${photos}`,
  tiles: {
    U: '.b.dd ebff. ehhii jjkk. .nnoo', F: '.nnoo ....p ....p ....q ....q', R: '.r.t. prvt. pxvyy qxzz. qBBCC', L: 'aee.. a.... c.... c.... .....',
  },
});

export const chimera5 = () => cube({
  n: 5, name: 'Chimera Bandaged 5×5 (Asymmetric)',
  about: `A 5×5×5 with four blocks of different sizes: 2×3×4, 3×3×1, 2×2×1 and a 4×2 slab. ${photos}`,
  tiles: {
    U: '...AA ...AA ...AA ...AA BBB..', F: 'BBB.. BBB.. BBB.. ...CC ...CC', R: '.AAAA .AAAA .AAAA C.... C....', L: '....B ....B ....B DDDD. DDDD.', B: 'AA... AA... AA... ..... .....',
  },
});

export const harley512 = () => cube({
  n: 5, name: 'Harley Bandaged 5×5 (Jammed 512 Cube)',
  about: 'Harley\'s 5×5×5 with a cross on every face and a mix of bars and blocks in the corners between its arms. Five of its six faces are on the shop\'s photos.',
  tiles: {
    U: 'aabcc ddbee ...ff ..ghh ..g..', F: '..g.. ..gii ..... jjkll mmkll', R: '..no. iino. ...qq ll... ll...', L: 'ad... ad... ..... ...u. ...u.', B: 'ccbaa rrbaa qq... ..s.. ..stt',
  },
});

export const pocketChange = () => {
  const red = (f: FaceId, [i, j, k]: Cell) => (f === 'U' || f === 'F' || f === 'L') && i <= 3 && j >= 1 && k >= 1;
  return cube({
    n: 5, name: 'Justin Bandaged 5×5 (Pocket Change)',
    about: 'Justin\'s 5×5×5 in two colours: red 2×2 tiles hold four cubies each and cover a 4×4×4 corner, the single gold tiles are only stickers. All that counts is to bring the red corner together.',
    tiles: { U: '..... aabb. aabb. ccdd. ccdd.', F: 'ccdd. ccdd. eeff. eeff. .....', L: '.aacc .aacc .ggee .ggee .....' },
    color: (f, c) => (red(f, c) ? 1 : 0),
    colors: ['#f0b321', '#cc1f2f'],
  });
};
