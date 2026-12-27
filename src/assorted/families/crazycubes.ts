/**
 * Cubes called "crazy", for one of two reasons.
 *
 * Circles: mf8's Unicorn (3x3x3 with four turning corners), Grilles I and Double Crazy Cube (two rings on every side); the mirror
 * cubes of Lee (2x2x2) and ShengShou (3x3x3), whose axes meet beside the middle of the cube.
 * Tilted axes: MoYu's Crazy Fisher and Crazy Windmill, Lee's 2x2x2s of the same names, ZePuzzles' 2x3x3. An ordinary Fisher or Windmill Cube turns its
 * axes about the upright one only; here they are tilted as well, so no side stays flat.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, length, mat3Vec, normalize, scale } from '../../puzzle/vec';
import { type Draft, type Family, COLORS, CORNERS, CUBE, CUBE_GROUP, D, FACES, PLAIN, STICKERS, TETRA_GROUP, X, Y, Z, at, cutsOf, grip, keptBy, neg, word } from '../kit';
import type { Cut, Grip, Look } from '../spec';
import { type Part, type Surf, allOf, anyOf, ball, cone, plane } from '../surface';
import { type Turner, rimAt, ringed, slab, turning } from './crazykit';

/** Half an edge is 1. Fitted (tools/assorted/groovefit.py); docs/crazy-shapes.md tells how well. */
export const CUBE_SIZES = {
  /** `cut`: the layers; `off`: x + y + z on the corners' cuts; `r`: radius of the circles. */
  unicorn: { cut: 0.461, off: 1.556, r: 0.666 },
  /** The corners’ balls have their middles `centre` along (1, 1, 1) and the radius `ball`. */
  grilles: { cut: 0.491, centre: 1.481, ball: 1.861, r: 0.702 },
  double: { cut: 0.2435, inner: 0.582, outer: 0.777 },
  /** `cut`: the layers; `r`: radius of the circles; `shift`: the middle of the cube, seen from where the axes meet. */
  mirror2: { r: 0.4654, shift: [0.333, 0.148, 0.074] as readonly number[] },
  mirror3: { cut: 0.341, r: 0.559, shift: [0.331, 0.074, 0.184] as readonly number[] },
  /** `turn`: the axes' own rotation from the cube's edges, as an axis times degrees; `shift` as above. */
  fisher3: { cut: 0.341, turn: [7.4, -45, -18.3] as readonly number[], shift: [0, 0, 0] as readonly number[] },
  windmill3: { cut: 0.339, turn: [17.4, 17.4, 17.4] as readonly number[], shift: [0, 0, 0] as readonly number[] },
  fisher2: { cut: 0, turn: [11, -45, -23.8] as readonly number[], shift: [0, 0, 0] as readonly number[] },
  windmill2: { cut: 0, turn: [21, -19.5, 13.8] as readonly number[], shift: [0, 0, 0] as readonly number[] },
  fisher233: { cut: 0.3395, turn: [18.3, -45, 7.4] as readonly number[], shift: [0, 0, 0] as readonly number[] },
};
const vec = (v: readonly number[]): Vec3 => [v[0], v[1], v[2]];

// ---------------------------------------------------------------- circles

const TURNING_CORNERS = ['UFR', 'UBL', 'DFL', 'DBR'] as const;
const unicorn = (): Draft => {
  const { cut, off, r } = CUBE_SIZES.unicorn;
  const sides = FACES.map(({ n }): Turner => ({ n, layer: plane(n, cut), rim: rimAt(r, 1), still: true }));
  const corner = (c: string) => plane(at(c), off / Math.sqrt(3));
  return {
    ...CUBE, group: TETRA_GROUP, name: 'mf8 Crazy Unicorn Cube', kind: 'Crazy cube', meta: 'mf8 · 62 mm · 2018', example: "U2 UFR U2 UFR'",
    about: 'A 3×3×3 whose other corners turn too, every second one with a part of the edges and middles beside it, and with a circle on every side. The circles stay behind when their sides turn. A quarter turn of a side brings uncut pieces across the corners’ cuts and blocks them, half a turn does not.',
    cuts: [...ringed(sides), ...cutsOf(...TURNING_CORNERS.map(corner))],
    grips: [
      ...FACES.map(({ name, label, n }, i) => grip(name, `${label} layer`, 'Faces', n, turning(sides[i]), 90, 2)),
      ...TURNING_CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[corner(c), 1]], 120, 3)),
    ],
    look: { ...STICKERS, border: 0.034, corner: 0.02, round: 0.016, ridge: 0.05 }, crumb: 4e-4, bandaged: true, scramble: 60,
  };
};

const grilles = (): Draft => {
  const { cut, centre, ball: large, r } = CUBE_SIZES.grilles;
  const sides = FACES.map(({ n }): Turner => ({ n, layer: plane(n, cut), rim: rimAt(r, 1), still: true }));
  const round = (c: string) => ball(scale(at(c), centre), large);
  return {
    ...CUBE, name: 'mf8 Crazy Grilles I', kind: 'Crazy cube', meta: 'mf8 · 66 mm', example: "R UFR R' UFR'",
    about: 'The Grilles I with a circle on every side: the six faces turn by 90 degrees and the eight corners, each inside a large ball, by 120 degrees. The circles stay behind when their sides turn; the corners take their share of them along.',
    cuts: [...ringed(sides), ...cutsOf(...CORNERS.map(round))],
    grips: [
      ...FACES.map(({ name, label, n }, i) => grip(name, `${label} face`, 'Faces', n, turning(sides[i]), 90, 2)),
      ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[round(c), -1]], 120, 1)),
    ],
    look: { ...STICKERS, border: 0.03, corner: 0.018, round: 0.014, ridge: 0.05 }, crumb: 4e-4, scramble: 50,
  };
};

const double = (): Draft => {
  const { cut, inner, outer } = CUBE_SIZES.double;
  const layer = (n: Vec3) => plane(n, cut);
  const [small, large] = [inner, outer].map((r) => (n: Vec3) => cone(n, rimAt(r, 1)));
  /** What stays behind when a side turns: nothing on white and yellow, both circles on green and blue, the inner one on red and orange. */
  const stays: Record<string, ((n: Vec3) => Surf) | null> = { U: null, D: null, F: large, B: large, R: small, L: small };
  const facesOf = (n: Vec3) => FACES.filter((f) => Math.abs(dot(f.n, n)) > 0.5 && stays[f.name]).map((f): Part => [allOf([layer(f.n), 1], [stays[f.name]!(f.n), -1]), -1]);
  return {
    ...CUBE, group: keptBox, name: 'mf8 Double Crazy Cube', kind: 'Crazy cube', meta: 'mf8 + DaYan · 62 mm', example: "R U R' F",
    about: 'A 3×3×3 with two circles on every side. White and yellow take both along when they turn, green and blue leave both behind, and red and orange leave only the inner one: there the ring between the circles turns with the side.',
    cuts: [
      ...cutsOf(...FACES.map(({ n }) => layer(n))),
      ...FACES.flatMap(({ n }, i): Cut[] => [{ s: large(n), within: [[i, 1]] }, { s: small(n), within: [[i, 1]] }]),
    ],
    grips: [
      ...FACES.map(({ name, label, n }) => grip(name, `${label} layer`, 'Faces', n, stays[name] ? [[layer(n), 1], [stays[name]!(n), 1]] : [[layer(n), 1]], 90, 2)),
      ...([['M', 'left', X], ['E', 'bottom', Y], ['S', 'front', Z]] as const).map(([name, side, n]) => {
        const walls: Part[] = [[layer(n), -1], [layer(neg(n)), -1]];
        const discs = facesOf(n);
        return grip(name, `middle layer, turning like the ${side}`, 'Middle layers', name === 'S' ? n : neg(n), discs.length ? [[anyOf([allOf(...walls), -1], ...discs), -1]] : walls, 90, 1);
      }),
    ],
    look: { ...STICKERS, border: 0.03, corner: 0.02, round: 0.015, ridge: 0.05 }, crumb: 4e-4, scramble: 45,
  };
};
/** The rotations that keep each pair of opposite sides. */
const keptBox: readonly Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 0, 0, 0, -1, 0, 0, 0, -1], [-1, 0, 0, 0, 1, 0, 0, 0, -1], [-1, 0, 0, 0, -1, 0, 0, 0, 1]];

// ---------------------------------------------------------------- mirror cubes

const ONE = [[1, 0, 0, 0, 1, 0, 0, 0, 1]] as readonly Mat3[];
/** A cube with its middle at `shift`, all sides of one colour. */
const shifted = (shift: readonly number[], color: string | null) => ({
  body: FACES.map(({ n }, i) => ({ s: plane(n, 1 + dot(n, vec(shift))), color: color ? 0 : i })),
  colors: color ? [color] : COLORS,
  offset: neg(vec(shift)),
});

const mirror2 = (): Draft => {
  const { r, shift } = CUBE_SIZES.mirror2;
  const far = (n: Vec3) => 1 + dot(n, vec(shift));
  const ring = (n: Vec3) => cone(n, rimAt(r, far(n)));
  // Where the large corner is, the mechanism holds it: the circles of the three thinner sides stay with it.
  const corner = vec([0, 1, 2].map((k) => (shift[k] < 0 ? -1 : 1)));
  return {
    ...CUBE, ...shifted(shift, '#cfd1d3'), group: ONE, name: 'Lee Crazy Mirror 2×2', kind: 'Crazy mirror cube', meta: 'Lee · 7.2 cm', example: "R U R' F2",
    about: 'A 2×2×2 in one colour whose axes meet beside its middle, with a circle on every side. Three circles go along when their sides turn, three stay behind. One corner is glued to the mechanism and decides which: the circles across from it are the ones that stay. Only the shape tells when it is solved.',
    cuts: [{ s: plane(Y, 0) }, { s: plane(Z, 0) }, { s: plane(X, 0) }, ...FACES.map(({ n }): Cut => ({ s: ring(n), within: [[[Y, Z, X].findIndex((a) => Math.abs(dot(a, n)) > 0.5), n[0] + n[1] + n[2] > 0 ? 1 : -1]] }))],
    grips: FACES.map(({ name, label, n }) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2)),
    carry: { corner, still: FACES.map(({ n }) => n as Vec3).filter((n) => dot(n, corner) < 0) },
    look: { ...STICKERS, border: 0.05, corner: 0.03 }, shifts: true, scramble: 30,
  };
};

const mirror3 = (): Draft => {
  const { cut, r, shift } = CUBE_SIZES.mirror3;
  const sides = FACES.map(({ n }): Turner => ({ n, layer: plane(n, cut), rim: rimAt(r, 1 + dot(n, vec(shift))), still: true }));
  /** Without the extensions, and its circles all alike. */
  const plain = FACES.map(({ n }): Turner => ({ n, layer: plane(n, cut), rim: 35, still: true }));
  const layer = (own: readonly Turner[], n: Vec3) => slab([[plane(n, cut), -1], [plane(neg(n), cut), -1]], own.filter((s) => Math.abs(dot(s.n, n)) > 0.5));
  return {
    ...CUBE, ...shifted(shift, '#39b3ea'), group: ONE, name: 'ShengShou Crazy Mirror 3×3', kind: 'Crazy mirror cube', meta: 'ShengShou', example: "R U R' F2",
    about: 'A 3×3×3 in one colour whose axes meet beside its middle, with a circle on every side. The circles stay behind when their sides turn, so a circle’s parts stand higher or lower than what is round them. Only the shape tells when it is solved.',
    cuts: ringed(sides), under: { body: CUBE.body, cuts: ringed(plain) },
    grips: [
      ...FACES.map(({ name, label, n }, i) => grip(name, `${label} layer`, 'Faces', n, turning(sides[i]), 90, 2, turning(plain[i]))),
      ...([['M', 'left', X], ['E', 'bottom', Y], ['S', 'front', Z]] as const).map(([name, side, n]) =>
        grip(name, `middle layer, turning like the ${side}`, 'Middle layers', name === 'S' ? n : neg(n), layer(sides, n), 90, 1, layer(plain, n))),
    ],
    look: { ...PLAIN, plastic: '#39b3ea', round: 0.035, inner: 0.02 }, crumb: 3e-3, shifts: true, scramble: 45,
  };
};

// ---------------------------------------------------------------- tilted axes

interface Tilted { readonly cut: number; readonly turn: readonly number[]; readonly shift: readonly number[] }
/** The rotation that lays the cube's axes on the puzzle's own. */
const turnOf = ({ turn }: Tilted): Mat3 => { const v = vec(turn); return length(v) > 1e-9 ? axisAngleMat3(normalize(v), length(v) * D) : ONE[0]; };

const TILED: Look = { ...STICKERS, border: 0.045, corner: 0.03, round: 0.026, ridge: 0.05 };
/** Lee's stickers leave a wide border and have rounder corners. */
const LEE: Look = { ...TILED, border: 0.078, corner: 0.06, round: 0.03 };
/** A cube cut by the layers of an NxNxN or, `flat`, of a 3x3x2 that stands askew in it. */
function tilted(size: Tilted, kind: '2' | '3' | '233', texts: Pick<Draft, 'name' | 'kind' | 'meta' | 'about' | 'example'>, look: Look = TILED): Draft {
  const m = turnOf(size);
  const axes = FACES.map((f) => ({ ...f, n: mat3Vec(m, f.n) }));
  const [u, , f, , r] = axes.map((a) => a.n);
  const half = plane(u, 0);
  const walls = axes.slice(2).map(({ n }) => plane(n, size.cut));
  const cuts = kind === '2' ? cutsOf(half, plane(f, 0), plane(r, 0)) : kind === '3' ? cutsOf(...axes.map(({ n }) => plane(n, size.cut))) : cutsOf(half, ...walls);
  const between = (n: Vec3): Part[] => [[plane(n, size.cut), -1], [plane(neg(n), size.cut), -1]];
  const slices = (degrees: number, names: readonly string[]): Grip[] =>
    ([['M', 'left', r], ['E', 'bottom', u], ['S', 'front', f]] as const).filter(([name]) => names.includes(name)).map(([name, side, n]) => grip(name, `middle layer, turning like the ${side}`, 'Middle layers', name === 'S' ? n : neg(n), between(n), degrees, 1));
  const grips =
    kind === '2' ? axes.map(({ name, label, n }) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2))
    : kind === '3' ? [...axes.map(({ name, label, n }) => grip(name, `${label} layer`, 'Faces', n, [[plane(n, size.cut), 1]], 90, 2)), ...slices(90, ['M', 'E', 'S'])]
    : [
        ...axes.slice(0, 2).map(({ name, label, n }) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2)),
        ...axes.slice(2).map(({ name, label, n }) => grip(name, `${label} side`, 'Sides', n, [[plane(n, size.cut), 1]], 180, 2)),
        ...slices(180, ['M', 'S']),
      ];
  return { ...CUBE, ...shifted(size.shift, null), group: length(vec(size.shift)) < 1e-9 ? keptBy(CUBE_GROUP, cuts) : ONE, cuts, grips, look, shifts: true, scramble: kind === '2' ? 25 : 40, ...texts };
}

export const CRAZY_SHAPED_CUBES: Family = {
  'mf8-crazy-unicorn-cube': unicorn,
  'mf8-crazy-grilles-i': grilles,
  'mf8-double-crazy-cube': double,
  'lee-crazy-mirror-2x2': mirror2,
  'shengshou-crazy-mirror-3x3': mirror3,
  'moyu-crazy-fisher-cube': () => tilted(CUBE_SIZES.fisher3, '3', {
    name: 'MoYu Crazy Fisher Cube', kind: '3×3 shape mod', meta: 'MoYu · 2014', example: "R U R' U'",
    about: 'MoYu’s Crazy YiLeng: a 3×3×3 turned by an eighth inside its cube like a Fisher Cube, and tilted towards a corner as well. No side is spared, so every turn changes the shape.',
  }),
  'moyu-crazy-windmill-cube': () => tilted(CUBE_SIZES.windmill3, '3', {
    name: 'MoYu Crazy Windmill Cube', kind: '3×3 shape mod', meta: 'MoYu · 2015', example: "R U R' U'",
    about: 'MoYu’s Crazy FengHuoLun: a 3×3×3 turned inside its cube about a line from corner to corner, so that all six sides look like a windmill. Every turn changes the shape.',
  }),
  'lee-crazy-fisher-2x2': () => tilted(CUBE_SIZES.fisher2, '2', {
    name: 'Lee Crazy Fisher 2×2', kind: '2×2 shape mod', meta: 'Lee · 5.8 cm', example: "R U R' U'",
    about: 'A 2×2×2 turned by an eighth inside its cube like a Fisher Cube and tilted towards a corner as well. Its eight pieces all differ, and every turn changes the shape.',
  }, LEE),
  'lee-crazy-windmill-2x2': () => tilted(CUBE_SIZES.windmill2, '2', {
    name: 'Lee Crazy Windmill 2×2', kind: '2×2 shape mod', meta: 'Lee · 5.8 cm', example: "R U R' U'",
    about: 'A 2×2×2 turned inside its cube about a line from corner to corner, so that all six sides look like a windmill. Every turn changes the shape.',
  }, LEE),
  'zepuzzles-crazy-fisher-2x3x3-tiled': () => tilted(CUBE_SIZES.fisher233, '233', {
    name: 'ZePuzzles Crazy Fisher 2×3×3', kind: '2×3×3 shape mod', meta: 'Xsquared · ZePuzzles', example: 'R U R F',
    about: 'A 2×3×3 filled out to a cube, turned by an eighth inside it like a Fisher Cube and tilted towards a corner as well. The two halves take quarter turns, the sides and slices half turns.',
  }),
};
