/** Cubes grown into each other. Their frames are the ones of the photos taken in mid-turn. */

import type { Vec3 } from '../../puzzle/vec';
import { type Cell, CUBE_VIEWS, type FaceId, FACE_NAME, NORMAL, cubeGrips, gridPieces } from '../grids';
import type { Grip } from '../spec';
import { CALVIN, type Draft, STICKERS } from './common';

const line = (n: number, from = 0) => Array.from({ length: n + 1 }, (_, i) => from + i);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const all = (xs: readonly number[], ys: readonly number[], zs: readonly number[]) => xs.flatMap((x) => ys.flatMap((y) => zs.map((z): Cell => [x, y, z])));

/** A layer beyond a plane (measured from the low corner of the puzzle) that turns about an axis of its own. */
const layer = (name: string, f: FaceId, at: number, centre: Vec3, group: string, label: string, rank = 0): Grip => {
  const s = NORMAL[f][0] + NORMAL[f][1] + NORMAL[f][2];
  return { name, label, group, axis: NORMAL[f], centre, degrees: 90, region: [[NORMAL[f], at * s]], rank };
};

/**
 * One 3×3×3 (cells x 0-2, y 1-3, z 1-3) and another (x 1-3, y 0-2, z 0-2) share eight cubies. The other eighteen are glued to the
 * layers next to them so that the whole looks like a 4×4×4.
 */
export function evilTwin(): Draft {
  const glue: Cell[][] = [all([1, 2], [1, 2], [1, 2])];
  for (let i = 0; i < 4; i++) {
    glue.push([[2, 3, Math.max(1, i)], [3, 3, i]]);
    if (i < 3) glue.push([[i, 3, 1], [i, 3, 0]]);
    glue.push([[1, 0, Math.min(2, i)], [0, 0, i]]);
    if (i > 0) glue.push([[i, 0, 2], [i, 0, 3]]);
  }
  for (const y of [1, 2]) glue.push([[3, y, 2], [3, y, 3]], [[0, y, 1], [0, y, 0]]);
  const [a, b]: [Vec3, Vec3] = [[1.5, 2.5, 2.5], [2.5, 1.5, 1.5]];
  const s = line(4);
  return {
    name: "Calvin's Evil Twin 4×4", kind: 'Fused cubes', meta: 'Two 3×3×3s in a 4×4×4',
    about: 'Two 3×3×3 cubes that share a 2×2×2 block, with cubies glued on until they look like a 4×4×4. Each has three layers of its own that turn about an axis half a cubie off the middle, so every quarter turn leaves a step. Only top and bottom turn at first.',
    colors: ['#b8323e', '#0aa83c', '#eceae6', '#f5861c', '#1d62c8', '#e8ea10'], look: { ...STICKERS, radius: 0.09, border: 0.11 },
    pieces: gridPieces({ at: [s, s, s], glue }),
    grips: [
      layer('U', 'U', 3, a, 'First cube', 'top layer', 1), layer('L', 'L', 1, a, 'First cube', 'left layer', 1), layer('F', 'F', 3, a, 'First cube', 'front layer', 1),
      layer('D', 'D', 1, b, 'Second cube', 'bottom layer', 1), layer('R', 'R', 3, b, 'Second cube', 'right layer', 1), layer('B', 'B', 1, b, 'Second cube', 'back layer', 1),
    ],
    example: "U R2 U'", views: CUBE_VIEWS, middle: [2, 2, 2],
  };
}

/** A 4×4×4 (x 0-3, y 1-4, z 1-4) and a 3×3×3 (x 2-4, y 0-2, z 0-2), the same way. */
export function devilTwin(): Draft {
  const glue: Cell[][] = [all([2, 3], [1, 2], [1, 2])];
  for (const y of [3, 4]) {
    for (const z of range(0, 4)) glue.push([[3, y, Math.max(1, z)], [4, y, z]]);
    for (const x of range(0, 3)) glue.push([[x, y, 1], [x, y, 0]]);
  }
  for (const z of range(0, 4)) for (const x of range(0, 4)) if (x < 2 || z > 2) glue.push([[Math.max(2, x), 0, Math.min(2, z)], [x, 0, z]]);
  for (const y of [1, 2]) {
    for (const z of [3, 4]) glue.push([[4, y, 2], [4, y, z]]);
    for (const x of [0, 1]) glue.push([[x, y, 1], [x, y, 0]]);
  }
  const [a, b]: [Vec3, Vec3] = [[2, 3, 3], [3.5, 1.5, 1.5]];
  const s = line(5);
  const pair = (f: FaceId, at: number, step: number) => [layer(f, f, at, a, '4×4×4', `outer ${FACE_NAME[f]} layer`, 2), layer(`${f}w`, f, at + step, a, '4×4×4', `two ${FACE_NAME[f]} layers`, 1)];
  return {
    name: 'Devil Twin 5×5', kind: 'Fused cubes', meta: '4×4×4 and 3×3×3 in a 5×5×5',
    about: 'Calvin Fan\'s 4×4×4 and 3×3×3 grown into each other at a 2×2×2 block and filled up to look like a 5×5×5. The two turn about different centres, so layers stick out and jam each other.',
    colors: CALVIN, look: { ...STICKERS, radius: 0.09, border: 0.11 },
    pieces: gridPieces({ at: [s, s, s], glue }),
    grips: [...pair('U', 4, -1), ...pair('L', 1, 1), ...pair('F', 4, -1), layer('D', 'D', 1, b, '3×3×3', 'bottom layer', 2), layer('R', 'R', 4, b, '3×3×3', 'right layer', 2), layer('B', 'B', 1, b, '3×3×3', 'back layer', 2)],
    example: "Uw R2 Uw'", views: CUBE_VIEWS, middle: [2.5, 2.5, 2.5],
  };
}

/** A 4×4×4 whose two opposite top corners are also corners of a 3×3×3 each. */
export function muscleMan(): Draft {
  // The cells count from the low corner of everything: the body starts at 2 (x, z) and 0 (y).
  const body = ([x, y, z]: Cell) => x >= 2 && x <= 5 && z >= 2 && z <= 5 && y <= 3;
  const left = ([x, y, z]: Cell) => x <= 2 && z <= 2 && y >= 3;
  const right = ([x, y, z]: Cell) => x >= 5 && z >= 5 && y >= 3;
  const s = line(8, -4);
  const pieces = gridPieces({
    at: [s, line(6, -2), s],
    without: (c) => !body(c) && !left(c) && !right(c),
    kind: ([c]) => (body(c) ? (left(c) || right(c) ? 'shared' : 'body') : left(c) ? 'left' : 'right'),
  });
  const joint = (side: (c: Cell) => boolean) => pieces.findIndex((p) => p.kind === 'shared' && side(p.own[0]));
  const arm = (prefix: string, only: string, frame: number, centre: Vec3, faces: readonly (readonly [FaceId, number])[]): Grip[] =>
    faces.flatMap(([f, end]) => [0, 1].map((deep): Grip => ({
      name: `${prefix}${f}${deep ? 'w' : ''}`, label: `${deep ? 'two layers' : 'outer layer'} of the ${only} cube`, group: only === 'left' ? 'Left 3×3×3' : 'Right 3×3×3',
      axis: NORMAL[f], centre, degrees: 90, region: [[NORMAL[f], end - 1 - deep]], only, frame, rank: deep ? 2 : 3,
    })));
  return {
    name: 'Muscle Man Fused 3×3-4×4-3×3', kind: 'Fused cubes', meta: '3×3×3 + 4×4×4 + 3×3×3',
    about: 'A 4×4×4 with a 3×3×3 on each shoulder. Each small cube shares one corner cubie with the big one: its other pieces turn freely about it, and the whole small cube rides along when the big cube turns that corner.',
    colors: ['#f3f3f0', '#d3242c', '#12b24a', '#f6d51f', '#f2622a', '#1584d8'], look: { ...STICKERS, radius: 0.09 },
    pieces,
    grips: [
      ...cubeGrips(4).map((g) => ({ ...g, group: `4×4×4 · ${g.group.toLowerCase()}` })),
      ...arm('a', 'left', joint(left), [-2.5, 2.5, -2.5], [['U', 4], ['L', 4], ['B', 4]]),
      ...arm('b', 'right', joint(right), [2.5, 2.5, 2.5], [['U', 4], ['R', 4], ['F', 4]]),
    ],
    example: "R U aU R'", views: { ...CUBE_VIEWS, corner: { dir: [1, 0.6, -1], up: [0, 1, 0] }, face: { dir: [1, 0, -1], up: [0, 1, 0] } }, middle: [0, 1, 0],
  };
}
