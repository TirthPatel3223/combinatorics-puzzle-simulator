/** Cubes joined at cubies they share, and cubes glued corner to corner. */

import { type Vec3, scale } from '../../puzzle/vec';
import { type CubePlan, type CubesOptions, type Joint, cubes, evenly, join, layersOf, looseCube } from '../bodies';
import { CUT, box, cornersOf } from '../geom';
import { FACES, type FaceId, gridPieces } from '../grids';
import type { LookFrom, Spec } from '../spec';
import { type Draft, SOLID, STICKERS } from './common';

/** Colours of the shops' photos. */
const [WHITE, YELLOW, ORANGE, RED, GREEN, BLUE] = ['#f3f3f0', '#f6df1b', '#f0862a', '#d5262f', '#1fa64a', '#1b62c4'];
/** The brighter plastic of the cubes without stickers. */
const [white, yellow, orange, red, green, blue] = ['#f2f0ec', '#f7dc12', '#fb8a1e', '#e5333a', '#2cb34a', '#1f7fd6'];
/** Calvin's black cubes: smaller stickers with a wide rim. */
export const RIMMED = { ...STICKERS, border: 0.105 } as const;
export const STICKERLESS = { ...SOLID, plastic: '#1c1d20', radius: 0.05, gap: 0.007 } as const;

const plan = (prefix: string, title: string, at: Vec3, n = 3): CubePlan => ({ prefix, title, n, at });

/** The way the photos have them: joined left to right, tilted when they only share a corner. */
export function viewsAlong(right: Vec3, up: Vec3, front: Vec3, corner: readonly [number, number, number] = [0.35, 0.55, 1]): Spec['views'] {
  const at = (r: number, u: number, f: number): Vec3 => [0, 1, 2].map((i) => right[i] * r + up[i] * u + front[i] * f) as unknown as Vec3;
  const look = (dir: Vec3, upwards: Vec3): LookFrom => ({ dir, up: upwards });
  return { corner: look(at(...corner), up), face: look(front, up), edge: look(at(0, 1, 1), at(0, 1, -1)) };
}
const DIAGONAL = viewsAlong([Math.SQRT1_2, Math.SQRT1_2, 0], [-Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1]);
const STEP = viewsAlong(scale([2, 1, 0], 1 / Math.sqrt(5)), scale([-1, 2, 0], 1 / Math.sqrt(5)), [0, 0, 1]);

type Rest = Pick<Draft, 'name' | 'kind' | 'meta' | 'about' | 'colors' | 'look' | 'views' | 'example'> & { readonly roam?: number };
const draft = (plans: readonly CubePlan[], rest: Rest, o?: CubesOptions): Draft => ({ ...cubes(plans, o), ...rest });

export const doubleCube1 = (): Draft => draft([plan('a', 'Left cube', [0, 0, 0]), plan('b', 'Right cube', [2, 2, 0])], {
  name: '3×3 Double Cube I', kind: 'Joined cubes', meta: 'Two 3×3×3s, one shared column',
  about: 'Two 3×3×3 cubes that share a column of three cubies along one edge. A face that holds the whole column carries the other cube along; a layer that would cut the column is stuck until a turn lays the column flat.',
  colors: [ORANGE, BLUE, WHITE, RED, GREEN, YELLOW], look: RIMMED, views: DIAGONAL, example: "aU bL aU' bL'",
});

export const doubleCube2 = (): Draft => draft([plan('a', 'Left cube', [0, 0, 0]), plan('b', 'Right cube', [2, 1, 0])], {
  name: '3×3 Double Cube II', kind: 'Joined cubes', meta: 'Two 3×3×3s, a shared 1×2×3',
  about: 'Two 3×3×3 cubes grown into each other by a 1×2×3 block. The block fills two of the three rows of a side, so each cube turns about one axis freely and gets one more face at a time.',
  colors: [red, green, white, orange, blue, yellow], look: STICKERLESS, views: STEP, example: "aR aD' aR' bL",
});

export const doubleCube3 = (): Draft => draft([plan('a', 'Back cube', [0, 0, 0]), plan('b', 'Front cube', [1, -1, 1])], {
  name: '3×3 Double Cube III (Fused)', kind: 'Joined cubes', meta: 'Two 3×3×3s, a shared 2×2×2',
  about: 'Two 3×3×3 cubes that share a 2×2×2 block. Each keeps three outer layers of its own that turn, like a cube with one big corner, and none of them ever moves the other cube.',
  colors: [ORANGE, BLUE, WHITE, RED, GREEN, YELLOW], look: RIMMED, example: "aU aL aU' bR",
  views: { corner: { dir: [-0.35, 0.42, 1], up: [0, 1, 0] }, face: { dir: [0, 0, 1], up: [0, 1, 0] }, edge: { dir: [0, 1, 1], up: [0, 1, -1] } },
});

export const tripleCube1 = (): Draft => draft([plan('a', 'Left cube', [0, 0, 0]), plan('b', 'Middle cube', [2, 2, 0]), plan('c', 'Right cube', [4, 4, 0])], {
  name: '3×3 Triple Cube I', kind: 'Joined cubes', meta: 'Three 3×3×3s in a row',
  about: 'Three 3×3×3 cubes in a row, each sharing a column of three cubies with the next. The one in the middle carries a cube on two opposite edges.',
  colors: [red, green, white, orange, blue, yellow], look: STICKERLESS, views: DIAGONAL, example: "aU bL bR cD",
});

export const tripleCube2 = (): Draft => draft([plan('a', 'Left cube', [0, 0, 0]), plan('b', 'Middle cube', [2, -1, 0]), plan('c', 'Right cube', [4, -2, 0])], {
  name: '3×3 Triple Cube II', kind: 'Joined cubes', meta: 'Three 3×3×3s, two shared 1×2×3s',
  about: 'Three 3×3×3 cubes, each grown into the next by a 1×2×3 block. The one in the middle has a block on two opposite sides, so its other faces open only when both blocks lie the same way.',
  colors: [green, orange, white, blue, red, yellow], look: STICKERLESS, example: "aR aU' bR cL",
  views: viewsAlong(scale([2, -1, 0], 1 / Math.sqrt(5)), scale([1, 2, 0], 1 / Math.sqrt(5)), [0, 0, 1]),
});

export const conjoinedTriple = (look?: string | null): Draft => draft([plan('a', 'Top cube', [0, 0, 0]), plan('b', 'Left cube', [-2, -2, 0]), plan('c', 'Right cube', [2, -2, 0])], {
  name: 'Conjoined Triple 3×3', kind: 'Joined cubes', meta: 'Three 3×3×3s in a pyramid',
  about: 'One 3×3×3 stands on two others and shares a column of three cubies with each. Its bottom face holds both columns, so at first it carries both cubes along.',
  colors: look === 'black' ? [RED, GREEN, WHITE, ORANGE, BLUE, YELLOW] : [red, green, white, orange, blue, yellow], look: look === 'black' ? RIMMED : STICKERLESS, example: "aD bR' aU cL",
  views: viewsAlong([1, 0, 0], [0, 1, 0], [0, 0, 1], [0.4, 0.5, 1]), roam: 2 * Math.SQRT2 + 1.5 * Math.sqrt(3),
});

export const doubleCube4 = (): Draft => draft([plan('a', 'Left cube', [0, 0, 0], 4), plan('b', 'Right cube', [3, 3, 0], 4)], {
  name: '4×4 Double Cube', kind: 'Joined cubes', meta: 'Two 4×4×4s, one shared edge',
  about: 'Two 4×4×4 cubes that share a whole edge of four cubies. Inner layers turn as on any 4×4×4 as long as they do not cut the shared edge.',
  colors: [green, red, yellow, blue, orange, white], look: STICKERLESS, views: DIAGONAL, example: "aU a2L bL bUw",
});

export const doubleCube5 = (): Draft => draft([plan('a', 'Left cube', [0, 0, 0], 5), plan('b', 'Right cube', [4, 4, 0], 5)], {
  name: '5×5 Double Cube', kind: 'Joined cubes', meta: 'Two 5×5×5s, one shared edge',
  about: 'Two 5×5×5 cubes that share a whole edge of five cubies. The shared edge is one stiff bar: every layer that would cut it waits until the bar lies in one face.',
  colors: [red, green, white, orange, blue, yellow], look: STICKERLESS, views: DIAGONAL, example: "aU a2L bL bUw",
});

/** Cells of the two cubes that carry the glue. */
const glued = (n: number): CubesOptions => ({ glue: [[[n - 1, n - 1, 0], [n, n - 1, 0]]] });
const glubicle = (n: number, colors: readonly string[], name: string): Draft => draft([plan('a', 'Left cube', [0, 0, 0], n), plan('b', 'Right cube', [n, n - 1, 1 - n], n)], {
  name, kind: 'Glued cubes', meta: `Two ${n}×${n}×${n}s, corner to corner`,
  about: `Two whole ${n}×${n}×${n} cubes with one corner of the first glued to a corner of the second, face to face. Neither blocks the other: a face that holds the glued corner swings the whole other cube round.`,
  colors, look: STICKERLESS, example: "aU bL aR' bD",
  views: viewsAlong([1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 1]),
}, glued(n));
export const glubicle2 = (): Draft => glubicle(2, [orange, white, green, red, yellow, blue], 'Glubicle Double 2×2');
export const glubicle3 = (): Draft => glubicle(3, [orange, yellow, blue, red, white, green], 'Glubicle Double 3×3');

/** A cubie of the 2×2×2 beside one of the 3×3×3, from the photos: it is an ordinary one, and the 3×3×3 a big one. */
const SMALL = 1.07;

export function hybrid32(size?: string | null): Draft {
  const small = size ? Number(size) : SMALL;
  // Its cubies end where the next row of the big cube begins, or those would run into each other.
  const centre: Vec3 = [2 + small, 2 + small, 1 - small];
  const big = gridPieces({ at: [[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3]] }).map((p): Joint => {
    if (p.own[0].join() !== '2,2,0') return { ...p, of: [0] };
    // The shared corner shows nothing. For the small cube it is the octant that is missing there.
    const octant = box([2, 2, 1 - small], [2 + small, 2 + small, 1]);
    return { ...p, of: [0, 1], tiles: [], cells: p.cells.map((c) => c.map((f) => ({ ...f, tag: CUT }))), hulls: [p.cells.flatMap(cornersOf), cornersOf(octant)] };
  });
  // The small cube has pink for orange, and a warmer yellow.
  const color = (f: FaceId) => (f === 'R' ? 6 : f === 'B' ? 7 : FACES.indexOf(f));
  const own = looseCube(evenly(2, centre, small), 1, color, ([x, y, z]) => x === 0 && y === 0 && z === 1);
  return {
    name: 'Hybrid Siamese 3×3-2×2', kind: 'Joined cubes', meta: '3×3×3 and 2×2×2, one shared corner',
    about: 'A big 3×3×3 and an ordinary 2×2×2 that share one corner cubie. Nothing blocks: three faces of each cube swing the other one round as they turn.',
    colors: [GREEN, ORANGE, WHITE, BLUE, RED, '#b9d92a', '#e0457b', YELLOW], look: STICKERS, example: "aU bF aR' bL",
    views: { corner: { dir: [0.6, 0.5, 1], up: [0, 1, 0] }, face: { dir: [0, 0, 1], up: [0, 1, 0] }, edge: { dir: [0, 1, 1], up: [0, 1, -1] } },
    ...join([
      { prefix: 'a', title: '3×3×3', centre: [1.5, 1.5, 1.5], radius: 1.5 * Math.sqrt(3), grips: layersOf(3) },
      { prefix: 'b', title: '2×2×2', centre, radius: small * Math.sqrt(3), grips: layersOf(2) },
    ], [...big, ...own]),
  };
}

export const hybrid43 = (): Draft => draft([plan('a', '4×4×4', [0, 0, 0], 4), plan('b', '3×3×3', [2, -1, 2])], {
  name: 'Hybrid Siamese 4×4 + 3×3', kind: 'Joined cubes', meta: '4×4×4 and 3×3×3, a shared 2×2×2',
  about: 'A 4×4×4 and a 3×3×3 grown into each other by two layers each way. The 2×2×2 they share is stiff, so the 4×4×4 keeps six turning layers and the 3×3×3 three.',
  colors: [ORANGE, BLUE, WHITE, RED, GREEN, YELLOW], look: RIMMED, example: "aU a2L bD bF'",
  views: { corner: { dir: [0.6, 0.45, 1], up: [0, 1, 0] }, face: { dir: [0, 0, 1], up: [0, 1, 0] }, edge: { dir: [0, 1, 1], up: [0, 1, -1] } },
});
