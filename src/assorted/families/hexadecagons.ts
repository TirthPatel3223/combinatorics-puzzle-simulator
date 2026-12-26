/**
 * DaYan's Hexadecagons: a triakis tetrahedron (12- and 16-Axis) or a triakis octahedron (30-Axis) with its sharp corners cut off,
 * and a turned cut under every face. A pentagon's neighbours stand at uneven steps round it, so it only stops where some of them come
 * to lie where others were; the large faces turn evenly.
 */

import { type Vec3, normalize } from '../../puzzle/vec';
import { HEXAGON_ALGORITHMS, OCTAGON_ALGORITHMS, PENTAGON_ALGORITHMS, WHEEL_ALGORITHMS } from '../algorithms';
import { BLUE, CUBE_GROUP, type Draft, FACES, type Family, GREEN, ORANGE, RED, STICKERS, TETRA_GROUP, WHITE, YELLOW, Y, at, grip, neg, word } from '../kit';
import type { Cut, Face, Grip } from '../spec';
import { type Surf, cylinder, gap, plane } from '../surface';

/** Fitted to the photos: distance of the large faces (the pentagons are at 1); for both kinds of cut the angle off its axis where it passes the radius 1.1, and how fast it rises from there outwards. */
export const TETRA_SIZES = { far: 0.905, pent: 0.752, pentRise: 0.55, hex: 0.915, hexRise: 0.38 };
export const OCTA_SIZES = { far: 0.888, pent: 0.481, pentRise: 1.06, wheel: 0.758, wheelRise: 0.58 };

/** Outside is beyond the cut, seen from the centre. */
export const dish = (a: Vec3, angle: number, rise: number): Surf => {
  const [rho, h] = [1.1 * Math.sin(angle), 1.1 * Math.cos(angle)];
  return { kind: 'lathe', a: normalize(a), line: [[0, h - rise * rho], [2.5, h + rise * (2.5 - rho)]], by: 0 };
};

interface Side {
  readonly name: string;
  readonly label: string;
  readonly n: Vec3;
  readonly color: number;
}
const letters = (v: Vec3): string => [v[1] > 0 ? 'U' : 'D', v[2] > 0 ? 'F' : 'B', v[0] > 0 ? 'R' : 'L'].join('');

// --- 12 and 16 axes. A hexagon and the three pentagons opposite it share a colour. ---

const HEXAGONS: readonly Side[] = (['DBL', 'UFL', 'DFR', 'UBR'] as const).map((name, color) => ({ name, label: `${word(name)} hexagon`, n: at(name), color }));
const PENTAGONS: readonly Side[] = (['UFR', 'UBL', 'DFL', 'DBR'] as const).flatMap((corner) =>
  [0, 1, 2].map((i): Side => {
    const s = at(corner);
    const n = s.map((x, j) => (j === i ? 3 * x : x)) as unknown as Vec3;
    const across = letters(s.map((x, j) => (j === i ? -x : x)) as unknown as Vec3);
    const main = corner[[2, 0, 1][i]];
    return { name: main + corner.replace(main, ''), label: `${word(main)} pentagon of the ${word(corner)} corner`, n, color: HEXAGONS.findIndex((h) => h.name === across) };
  }),
);
const tetraBody = (): Face[] => [
  ...PENTAGONS.map(({ n, color }): Face => ({ s: plane(n, 1), color })),
  ...HEXAGONS.map(({ n, color }): Face => ({ s: plane(n, TETRA_SIZES.far), color })),
];
const tetra = (fused: boolean, d: Pick<Draft, 'name' | 'about' | 'example'>): Draft => {
  const { pent, pentRise, hex, hexRise } = TETRA_SIZES;
  const small = PENTAGONS.map(({ n }) => dish(n, pent, pentRise));
  const large = HEXAGONS.map(({ n }) => dish(n, hex, hexRise));
  // With 12 axes the edges between a pentagon and a hexagon are one piece with the pentagon's centre: there the hexagon has no cut.
  const twice = (p: Vec3) => small.filter((s) => gap(s, p) > 0).length > 1;
  const cuts: Cut[] = [...small.map((s): Cut => ({ s })), ...large.map((s): Cut => ({ s, ...(fused ? { where: twice } : {}) }))];
  const grips: Grip[] = [
    ...(fused ? [] : HEXAGONS.map(({ name, label, n }, i) => grip(name, label, 'Hexagons', n, [[large[i], 1]], 60, 2))),
    ...PENTAGONS.map(({ name, label, n }, i) => grip(name, label, 'Pentagons', n, [[small[i], 1]], 0, 1)),
  ];
  return {
    kind: 'Hexadecagon', meta: 'DaYan', body: tetraBody(), colors: [YELLOW, RED, GREEN, BLUE], cuts, grips, group: TETRA_GROUP, look: { ...STICKERS, border: 0.038, corner: 0.012 },
    views: { corner: { dir: [0.35, 0.75, 1], up: Y }, face: { dir: at('UFL'), up: Y }, edge: { dir: [0, 1, 1], up: Y } }, jumbles: true, scramble: 0, walk: 16,
    algorithms: fused ? PENTAGON_ALGORITHMS : [...PENTAGON_ALGORITHMS, ...HEXAGON_ALGORITHMS], rounds: fused ? 10 : 14, ...d,
  };
};

// --- 30 axes. A pentagon lies between two of the large faces and has the colour of the third one, which it leans to. ---

const T = Math.SQRT2 - 1;
const LARGE: readonly Side[] = FACES.map(({ name, label, n }, color) => ({ name, label: `${label} octagon`, n, color }));
const SMALL: readonly Side[] = FACES.flatMap((a, i) =>
  FACES.slice(i + 1).flatMap((b) =>
    FACES.flatMap((c, color): Side[] => {
      const n = [0, 1, 2].map((k) => a.n[k] + b.n[k] + T * c.n[k]) as unknown as Vec3;
      return [a, b, c].every((f, k, all) => all.every((g, l) => k === l || !f.n.some((x, m) => x && g.n[m]))) ? [{ name: a.name + b.name + c.name, label: `${a.label} ${b.label} pentagon towards the ${c.label}`, n, color }] : [];
    }),
  ),
);
export const octaSides = { LARGE, SMALL };

/** The 30-Axis Wheels of Wisdom: how wide the wheels are, how far they reach, and where the stickers on their rims begin. */
export const WHEEL_SIZES = { radius: 0.667, height: 1.027, foot: 0.805 };
/** Wheels that stand out of every face, in the face's colour all round. */
export const standing = (radius: number, height: number, rim: Pick<Face, 'least'> & { readonly from?: number } = {}): Face[] =>
  FACES.flatMap(({ n }, i): Face[] => [
    { s: plane(n, height), color: i, part: i + 1 },
    { s: cylinder([0, 0, 0], n, radius), color: i, part: i + 1, ...(rim.least ? { least: rim.least } : {}), ...(rim.from ? { trim: [[plane(n, rim.from), 1]] as const } : {}) },
    { s: plane(neg(n), 0.1), color: i, part: i + 1 },
  ]);

const octa = (): Draft => {
  const { far, pent, pentRise, wheel, wheelRise } = OCTA_SIZES;
  const small = SMALL.map(({ n }) => dish(n, pent, pentRise));
  const large = LARGE.map(({ n }) => dish(n, wheel, wheelRise));
  return {
    name: '30-Axis Hexadecagon', kind: 'Hexadecagon', meta: 'DaYan', example: 'FLD- FRD+ DFR- FLD-', about: 'Six octagons and 24 pentagons, and every one of them turns. The octagons turn by eighths while they hold their eight long edges; a pentagon stops only where some of its neighbours line up.',
    body: [...LARGE.map(({ n, color }): Face => ({ s: plane(n, far), color })), ...SMALL.map(({ n, color }): Face => ({ s: plane(n, 1), color }))],
    colors: [WHITE, YELLOW, GREEN, BLUE, RED, ORANGE], cuts: [...large, ...small].map((s) => ({ s })), group: CUBE_GROUP, look: { ...STICKERS, border: 0.026, corner: 0.01, round: 0.018, ridge: 0.03 },
    grips: [
      ...LARGE.map(({ name, label, n }, i) => grip(name, label, 'Octagons', n, [[large[i], 1]], 45, 2)),
      ...SMALL.map(({ name, label, n }, i) => grip(name, label, 'Pentagons', n, [[small[i], 1]], 0, 1)),
    ],
    views: { corner: { dir: [0.6, 0.5, 1], up: Y }, face: { dir: [0, 0, 1], up: Y }, edge: { dir: [1, 0, 1], up: Y } }, jumbles: true, scramble: 0, walk: 16, algorithms: OCTAGON_ALGORITHMS, rounds: 18,
  };
};

export const HEXADECAGONS: Family = {
  'dayan-12-axis-hexadecagon': () => tetra(true, { name: '12-Axis Hexadecagon', example: "UFR+ RDB+ UFR-", about: 'Four hexagons and twelve pentagons in four colours. Only the pentagons turn, and each carries its two edges beside the hexagons for good.' }),
  'dayan-16-axis-hexadecagon': () => tetra(false, { name: '16-Axis Hexadecagon', example: "UBL2+ LDF2+ UFL' LDF-", about: 'Four hexagons and twelve pentagons in four colours, and all of them turn. The hexagons turn by sixths; a pentagon stops only where some of its neighbours line up, and blocks the others there.' }),
  'dayan-30-axis-hexadecagon': octa,
  'dayan-30-axis-wheels-of-wisdom': () => {
    const base = octa();
    return {
      ...base, name: '30-Axis Wheels of Wisdom', kind: 'Wheels', algorithms: WHEEL_ALGORITHMS, example: 'DRF2- BLD+ DRF+ BLD-', body: [...base.body, ...standing(WHEEL_SIZES.radius, WHEEL_SIZES.height, { from: WHEEL_SIZES.foot })],
      grips: base.grips.map((g) => (g.group === 'Octagons' ? { ...g, group: 'Wheels', label: g.label.replace('octagon', 'wheel') } : g)),
      about: 'The 30-Axis Hexadecagon with a wheel standing out of each of its six large faces. The wheels turn by eighths; the 24 pentagons between them take parts of the wheels along.',
    };
  },
};
