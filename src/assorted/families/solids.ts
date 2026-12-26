/** Ball-like and spiky solids with flat cuts: the Cane Ball, the Rainbow Cubes and the Wolf Tooth Cube. */

import { type Vec3, scale } from '../../puzzle/vec';
import { type Draft, type Family, CORNERS, CUBE_GROUP, CUBE_VIEWS, EDGES, FACES, HALVES, STICKERS, at, cutsOf, grip, word } from '../kit';
import type { Face, Grip, InkCell } from '../spec';
import { type Surf, plane } from '../surface';

const S2 = Math.SQRT2;
const S3 = Math.sqrt(3);
const zero = (i: number): Surf => plane([i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0], 0);

// --- Cane Ball: a 4x4x4 in a rhombicuboctahedron, one colour for every eighth. ---

/** Half the side of the small squares: the solid is the regular one, and the layers are cut along its edges. */
export const CANE = S2 - 1;
const CANE_COLORS = ['#c3c8ce', '#14a44d', '#d9222f', '#ffd60a', '#1667d9', '#f6f6f3', '#6b2f8f', '#ff7a14'];
const EIGHTHS = ['UFL', 'UFR', 'UBR', 'UBL', 'DFL', 'DFR', 'DBR', 'DBL'];
const caneFaces: { name: string; s: Surf }[] = [
  ...FACES.map(({ name, n }) => ({ name, s: plane(n, 1) })),
  ...EDGES.map((e) => ({ name: e, s: plane(at(e), (1 + CANE) / S2) })),
  ...CORNERS.map((c) => ({ name: c, s: plane(at(c), (1 + 2 * CANE) / S3) })),
];
/** The eighth with these signs, taken from a face's own direction and, where that is 0, from the split. */
const eighthsOf = (name: string): { color: number; sides: InkCell['sides'] }[] => {
  const v = at(name);
  return EIGHTHS.flatMap((e, color) => {
    const q = at(e);
    if (v.some((x, i) => x !== 0 && x !== q[i])) return [];
    return [{ color, sides: v.flatMap((x, i) => (x === 0 ? [[zero(i), q[i] as 1 | -1] as const] : [])) }];
  });
};

const caneGrips: Grip[] = FACES.flatMap(({ name, label, n }) => [
  grip(name, `${label} layer`, 'Faces', n, [[plane(n, CANE), 1]], 90, 2),
  grip(`2${name}`, `slice beside the ${label}`, 'Slices', n, [[plane(n, 0), 1], [plane(n, CANE), -1]], 90, 1),
]);

const caneBall = (): Draft => ({
  name: 'Cane Ball', kind: 'Ball', meta: 'LanLan', about: 'A 4×4×4 cut to a ball of 26 flat faces, woven like a cane ball. Every eighth of it has a colour of its own.',
  body: caneFaces.map(({ name, s }): Face => ({ s, color: eighthsOf(name)[0].color })), colors: CANE_COLORS,
  ink: caneFaces.flatMap(({ name }, face) => eighthsOf(name).map((c): InkCell => ({ face, ...c }))),
  cuts: cutsOf(...FACES.map(({ n }) => plane(n, CANE)), ...[0, 1, 2].map(zero)),
  grips: caneGrips, group: CUBE_GROUP, views: CUBE_VIEWS, look: { ...STICKERS, border: 0.042, corner: 0.035 }, scramble: 40, example: "U R' 2F2",
});

// --- Rainbow Cubes: a cuboctahedron with a cut halfway to each of its triangles. ---

/** Squares by name, then triangles by corner. The two triangles that no photo shows (UBR, DFL) are guesses. */
const SQUARES: Record<string, string> = { U: '#f4731c', D: '#e0263a', F: '#f6f6f3', B: '#ffd60a', R: '#2ea3dc', L: '#2fb457' };
const TRIANGLES: Record<string, string> = { UFR: '#0c5b45', UFL: '#b4b7de', UBL: '#e8609b', UBR: '#7a4a23', DFR: '#6d4a9c', DFL: '#7d858d', DBL: '#3558c4', DBR: '#a5dc7c' };
const RAINBOW_COLORS = [...FACES.map((f) => SQUARES[f.name]), ...CORNERS.map((c) => TRIANGLES[c])];
/** The colours of the version without stickers, in the same order; only the photo comparison needs them. */
export const RAINBOW_PLAIN = [...FACES.map((f) => ({ U: '#f4731c', D: '#e0263a', F: '#f6f6f3', B: '#ffb42a', R: '#2f8fe6', L: '#1fc041' })[f.name as 'U']), ...CORNERS.map((c) => ({ UFR: '#1f7a3c', UFL: '#ffd60a', UBL: '#f285b5', UBR: '#c3c6c6', DFR: '#7b2fa0', DFL: '#85898e', DBL: '#7a4a23', DBR: '#17181b' })[c])];
const rainbowBody: Face[] = [...FACES.map(({ n }) => n), ...CORNERS.map((c) => scale(at(c), 1 / S3) as Vec3)].map((n, i) => ({ s: plane(n, i < 6 ? 1 : 2 / S3), color: i }));
const third = (c: string): Surf => plane(at(c), 1 / S3);
const THIRDS = CORNERS.map((c) => grip(c, `${word(c)} triangle`, 'Triangles', at(c), [[third(c), 1]], 120, 1));
const rainbow = (border: number, d: Pick<Draft, 'name' | 'about' | 'example' | 'cuts' | 'grips'>): Draft => ({
  kind: 'Cuboctahedron', meta: 'WitEden', body: rainbowBody, colors: RAINBOW_COLORS, group: CUBE_GROUP, views: CUBE_VIEWS, look: { ...STICKERS, border, corner: 0.05 }, scramble: 30, ...d,
});

// --- Wolf Tooth: a cube and an octahedron through each other, turning as a 2x2x2. ---

const TOOTH_COLORS = ['#ffd60a', '#f6f6f3', '#1d3fbf', '#14a44d', '#d9222f', '#ff7a14', '#ff9a3c', '#4a86ea', '#ffffff', '#7b2fa0', '#fff04a', '#b9bfc6', '#6fdc8c', '#a3172a'];
const toothBody: Face[] = [
  ...FACES.map(({ n }, i): Face => ({ s: plane(n, 1), color: i, part: 0 })),
  ...CORNERS.map((c, i): Face => ({ s: plane(at(c), 2 / S3), color: 6 + i, part: 1 })),
];

export const SOLIDS: Family = {
  'lanlan-cane-ball': caneBall,
  'witeden-rainbow-cube': () =>
    rainbow(0.052, { name: 'Rainbow Cube', example: "UFR DFL' UBL", cuts: cutsOf(...CORNERS.map(third)), grips: THIRDS, about: 'Six squares and eight triangles in fourteen colours. The three pieces round a triangle turn with it; it works like a Dino Cube, so no piece can ever be flipped in its place.' }),
  'witeden-rainbow-plus-cube': () =>
    rainbow(0.026, { name: 'Rainbow Plus Cube', example: "UFR U DFL' R2", cuts: cutsOf(...CORNERS.map(third), ...[0, 1, 2].map(zero)), grips: [...THIRDS, ...HALVES], about: 'The Rainbow Cube with every piece cut in two, so that it turns in halves like a 2×2×2 as well.' }),
  'lanlan-wolf-tooth-cube': () => ({
    name: 'Wolf Tooth Cube', kind: '2x2x2', meta: 'LanLan', example: "U R2 F'", about: 'A cube and an octahedron through each other, cut into eight pieces that turn as a 2×2×2. Every piece has a corner of the cube and three points of the octahedron.',
    body: toothBody, colors: TOOTH_COLORS, cuts: cutsOf(...[0, 1, 2].map(zero)), grips: HALVES, group: CUBE_GROUP, views: CUBE_VIEWS, look: { ...STICKERS, border: 0.055, corner: 0.05 }, scramble: 20,
  }),
};
