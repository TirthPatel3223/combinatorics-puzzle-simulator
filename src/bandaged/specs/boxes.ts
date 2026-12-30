/** Box puzzles whose layers are not all alike. Lengths in thirds of the cube unless said otherwise. */

import type { Vec3 } from '../../puzzle/vec';
import { insetConvex, tube } from '../geom';
import { type Cell, CUBE_VIEWS, type FaceId, FACE_NAME, NORMAL, beyond, even, faceGrips, gridPieces } from '../grids';
import type { Grip, Half, Piece } from '../spec';
import { type Draft, SOLID, STICKERS } from './common';

const minus = (n: Vec3): Vec3 => [-n[0], -n[1], -n[2]];
const slice = (name: string, f: FaceId, from: number, to: number): Grip => ({ name, label: 'middle layer', group: 'Middle layers', axis: NORMAL[f], degrees: 90, region: [beyond(f, from), [minus(NORMAL[f]), -to] as Half] });
export const SLICES: readonly Grip[] = [slice('M', 'L', -0.5, 0.5), slice('E', 'D', -0.5, 0.5), slice('S', 'F', -0.5, 0.5)];
const ORDER: readonly FaceId[] = ['R', 'L', 'U', 'D', 'F', 'B'];

const WITEDEN = ['#f4f4f1', '#1b8f3e', '#f0682a', '#f3d51c', '#c9202f', '#1d5fc4'];

/** The big stickers of the Roadblocks leave a wider rim than the thin ones. */
const rimmed = (p: Piece): Piece => ({
  ...p, tiles: p.tiles.map((t) => {
    const size = [0, 1].map((k) => Math.max(...t.outline.map((q) => q[k])) - Math.min(...t.outline.map((q) => q[k])));
    return Math.min(...size) > 0.5 ? { ...t, outline: insetConvex(t.outline, 0.06)! } : t;
  }),
});

/** Every edge is sliced along its length; the centre of each face along one of its sides, going round the corner. */
export function roadblock1(): Draft {
  const s = [-1.5, -0.5, -1 / 6, 1 / 6, 0.5, 1.5];
  const bar = (axis: number, at: number, end: number): readonly [Cell, Cell][] => [1, 2, 3].map((i) => {
    const [lo, hi] = [[1, 1, 1], [3, 3, 3]];
    lo[axis] = hi[axis] = i;
    lo[at] = hi[at] = end;
    return [lo as unknown as Cell, hi as unknown as Cell] as const;
  });
  const blocks = [...bar(1, 2, 4), ...bar(1, 2, 0), ...bar(2, 0, 4), ...bar(2, 0, 0), ...bar(0, 1, 4), ...bar(0, 1, 0)];
  return {
    name: 'WitEden Roadblock I', kind: 'Bandaged cuboid', meta: '5 layers each way',
    about: 'WitEden\'s cube of three crossed 3×3×9s. Every edge is cut into three thin slices, and so is every centre, but a centre lines up with only one of the two thin cuts that meet it: the others are blocked until the faces have turned.',
    colors: ['#e06c6a', '#23914a', '#f4f4f1', '#f0862a', '#1d5fc4', '#f3d51c'], look: { ...STICKERS, radius: 0.04, border: 0.055, corner: 0.09 },
    pieces: gridPieces({ at: [s, s, s], blocks }).map(rimmed),
    grips: [
      ...faceGrips(0.5),
      ...ORDER.map((f): Grip => ({ name: `2${f}`, label: `face and one thin slice, ${FACE_NAME[f]}`, group: 'One slice deeper', axis: NORMAL[f], degrees: 90, region: [beyond(f, 1 / 6)], rank: -1 })),
      ...ORDER.map((f): Grip => ({ name: `3${f}`, label: `face and two thin slices, ${FACE_NAME[f]}`, group: 'Two slices deeper', axis: NORMAL[f], degrees: 90, region: [beyond(f, -1 / 6)], rank: -2 })),
    ],
    example: "F 2R F'", views: CUBE_VIEWS,
  };
}

/** Under a thick layer with upright slices lie six thin ones. */
export function roadblock2(): Draft {
  const x = [-1.5, -0.5, -1 / 6, 1 / 6, 0.5, 1.5];
  const y = [-1.5, -7 / 6, -5 / 6, -0.5, -1 / 6, 1 / 6, 0.5, 1.5];
  const blocks: [Cell, Cell][] = [];
  const thirds = [[0, 0], [1, 3], [4, 4]];
  for (let j = 0; j < 6; j++) for (const [a, b] of thirds) for (const [c, d] of thirds) blocks.push([[a, j, c], [b, j, d]]);
  blocks.push([[1, 6, 1], [3, 6, 3]]);
  const layer = (n: number, f: 'U' | 'D'): Grip => ({ name: `${n}${f.toLowerCase()}`, label: `${n === 1 ? 'thin layer' : `${n} thin layers' depth`} from the ${FACE_NAME[f]}`, group: f === 'U' ? 'From the top' : 'From the bottom', axis: NORMAL[f], degrees: 90, region: [beyond(f, 1.5 - n / 3)], rank: f === 'U' ? 0 : -n });
  return {
    name: 'WitEden Roadblock II', kind: 'Bandaged cuboid', meta: '7 layers',
    about: 'WitEden\'s 3×3×9 with a roadblock: the three thin layers on top are one thick layer, and its edges are sliced upright. Side turns carry those upright strips between the thin layers and jam them.',
    colors: ['#f4f4f1', '#a83246', '#17783a', '#f3d51c', '#1d5fc4', '#f0862a'], look: { ...STICKERS, radius: 0.04, border: 0.055, corner: 0.09 },
    pieces: gridPieces({ at: [x, y, x], blocks }).map(rimmed),
    grips: [...faceGrips(0.5).filter((g) => g.name !== 'U' && g.name !== 'D'), ...[3, 4, 1, 2].map((n) => layer(n, 'U')).sort((a, b) => a.name.localeCompare(b.name)), ...[1, 2, 3, 4].map((n) => layer(n, 'D'))],
    example: "R 3u R' 1d", views: CUBE_VIEWS,
  };
}

/** Thin layer and big layer; the axes pass along one side of the thin layers. */
export const CAMOUFLAGE = { thin: 0.6, big: 1.2 };
export function camouflage(): Draft {
  const { thin: t, big: a } = CAMOUFLAGE;
  const s = [-t - a, -t, 0, a];
  const cut = (f: FaceId, d: number, name: string, label: string, group: string, rank: number): Grip => ({ name, label, group, axis: NORMAL[f], degrees: 90, region: [beyond(f, d)], rank });
  return {
    name: 'WitEden Camouflage 3×3×3', kind: 'Bandaged cuboid', meta: 'Extended 4×4×4',
    about: 'WitEden\'s 4×4×4 in disguise. The thin middle layers sit beside the axes, not on them, so a quarter turn leaves steps in the outline and pieces across other cuts.',
    colors: WITEDEN, look: { ...STICKERS, radius: 0.04, border: 0.06, corner: 0.12 },
    pieces: gridPieces({ at: [s, s, s] }),
    grips: [
      ...ORDER.map((f) => cut(f, 0, `${f}w`, `${FACE_NAME[f]} half`, 'Halves', 0)),
      ...ORDER.map((f) => cut(f, t, f, `outer ${FACE_NAME[f]} layer`, 'Outer layers', 1)),
    ],
    example: "Rw U Rw'", views: CUBE_VIEWS, middle: [-t / 2, -t / 2, -t / 2],
  };
}

/** Pieces of an arm of the X-Cube Master: two layers of nine. */
const WHOLE_ARM = 18;
export function xCube(): Draft {
  const s = even(7);
  const cut = (f: FaceId, d: number, name: string, label: string, group: string, rank: number): Grip => ({ name, label, group, axis: NORMAL[f], degrees: 90, region: [beyond(f, d)], rank });
  const arms: readonly FaceId[] = ['R', 'L', 'U', 'D'];
  const grips: Grip[] = [
    ...faceGrips(0.5).map((g) => ({ ...g, label: g.label.replace('face', 'side of the core'), group: 'Core and arms' })),
    ...arms.map((f) => cut(f, 2.5, `${f}o`, `end of the ${FACE_NAME[f]} arm`, 'Ends of the arms', 2)),
    ...arms.map((f) => cut(f, 1.5, `${f}a`, `whole ${FACE_NAME[f]} arm`, 'Arms', 1)),
  ];
  // The end of an arm is held by the layer under it. When a core turn has carried a row of the arm off to another side,
  // the end would swing out over the gap with nothing to hold on to: it is bandaged to the layer below until the arm is whole.
  const under = new Map(arms.map((f) => [grips.findIndex((g) => g.name === `${f}o`), { arm: grips.findIndex((g) => g.name === `${f}a`), side: FACE_NAME[f] }]));
  return {
    name: 'X-Cube Master', kind: 'Extended cube', meta: '3×3×3 with four arms',
    about: 'Dane Christianson\'s X-Cube with one more layer per arm: a 3×3×3 grown by two layers on four of its sides, sold by Moving Parts as the X2. Turning a layer that carries arms changes the outline: rows of an arm stand out on other sides. While an arm has such a gap its end is held by the rest of it and cannot turn alone.',
    colors: ['#2167c9', '#cf2430', '#f4f4f1', '#1b9a48', '#f08126', '#f3d51c'], look: { ...STICKERS, radius: 0.04 },
    pieces: gridPieces({ at: [s, s, even(3)], without: ([i, j]) => (i < 2 || i > 4) && (j < 2 || j > 4) }),
    grips,
    rule: (state, grip) => {
      const at = under.get(grip);
      return at && state.members(at.arm)?.length !== WHOLE_ARM ? `The ${at.side} arm has a gap, so its end cannot turn by itself` : null;
    },
    example: "Ra U Ra' F", views: CUBE_VIEWS,
  };
}

export function padlock(): Draft {
  const s = even(3);
  const pieces = gridPieces({ at: [s, s, s], glue: [[[1, 2, 0], [1, 2, 2]]] });
  const [h, r, z, rod] = [2.95, 0.42, 1.02, 0.17];
  const path: Vec3[] = [[0, 1.4, -z], [0, h - r, -z]];
  for (let i = 1; i <= 8; i++) path.push([0, h - r + r * Math.sin((i * Math.PI) / 16), -z + r - r * Math.cos((i * Math.PI) / 16)]);
  for (let i = 0; i < 8; i++) path.push([0, h - r + r * Math.cos((i * Math.PI) / 16), z - r + r * Math.sin((i * Math.PI) / 16)]);
  path.push([0, h - r, z], [0, 1.4, z]);
  return {
    name: "Calvin's Padlock Bandaged 3×3 (Metallized)", kind: 'Bandaged 3×3×3', meta: '3×3×3',
    about: 'A metallized 3×3×3 with a steel shackle through two opposite edges of the silver face. The shackle stands over the centre, so the two faces it is locked to cannot turn.',
    colors: ['#c9ccd0', '#c02233', '#1f8a2c', '#cda42c', '#d9731f', '#1f4fb8', '#c3c7cc'], look: { ...SOLID, plastic: '#3a3d42', metal: true },
    pieces: pieces.map((p) => (p.own.length > 1 ? { ...p, kind: 'shackle', solid: (out) => tube(out, path, rod, 6), reach: [[-rod, h, -z - rod], [rod, h, z + rod]] as Vec3[] } : p)),
    grips: [...faceGrips(0.5), ...SLICES],
    example: "R U R' U'", views: CUBE_VIEWS, middle: [0, 0.35, 0],
  };
}
