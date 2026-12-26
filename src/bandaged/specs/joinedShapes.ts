/** Octagonal barrels, pyraminxes and megaminxes joined into one. */

import { type Mat3, type Vec3, add, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type BodyPlan, type Joint, join, layersOf } from '../bodies';
import { CUT, type Poly, between, clip, cornersOf, middleOf, split } from '../geom';
import { type Cell, type FaceId, gridPieces } from '../grids';
import type { Grip } from '../spec';
import type { Draft } from './common';
import { STICKERS } from './common';
import { viewsAlong } from './joined';
import { tilesOf } from './shapes';

const [WHITE, YELLOW, ORANGE, RED, GREEN, BLUE] = ['#f3f3f0', '#f6df1b', '#f0862a', '#d5262f', '#1fa64a', '#1b62c4'];
const R2 = Math.SQRT1_2;
const DIAGONAL = viewsAlong([R2, R2, 0], [-R2, R2, 0], [0, 0, 1]);

const own = (cells: readonly Poly[], kind: string, of: readonly number[], hulls?: Joint['hulls']): Joint => {
  const tiles = cells.flatMap(tilesOf);
  return { kind: tiles.length ? kind : 'inside', cells, tiles, hidden: !tiles.length, of, hulls };
};

// ---------------------------------------------------------------- octagonal barrels

/** The slanted sides lie this far outside the diagonal of the corner cells, as measured on photos. */
const SLANT = 0.03;
/** Border of the three-cornered stickers. */
const SLIM = 0.045;

/** Cubes and barrels in a row from corner to corner. A barrel is a cube without the outer halves of its four upright corner columns. */
function row(shapes: readonly ('cube' | 'barrel')[], out45 = SLANT): ReturnType<typeof join> {
  const plans = shapes.map((_, i): Vec3 => [2 * i, 2 * i, 0]);
  const n = 2 * shapes.length + 1;
  const line = Array.from({ length: n + 1 }, (_, i) => i);
  const owners = (c: Cell) => plans.flatMap((p, k) => (c.every((x, a) => x >= p[a] && x < p[a] + 3) ? [k] : []));
  const glue = plans.slice(1).map(([x, y]) => [0, 1, 2].map((z): Cell => [x, y, z]));
  const pieces = gridPieces({ at: [line, line, [0, 1, 2, 3]], without: (c) => !owners(c).length, glue }).map((p): Joint => {
    const of = owners(p.own[0]);
    const cells = p.cells.flatMap((poly, i): Poly[] => {
      const c = p.own[i];
      const corner = (k: number) => c.slice(0, 2).every((x, a) => x !== plans[k][a] + 1);
      if (of.some((k) => shapes[k] === 'cube') || !corner(of[0])) return [poly];
      // The slanted cut runs from corner to corner of the square and has the colour of the side before it, going clockwise.
      const out = (k: number): Vec3 => [c[0] === plans[k][0] ? -R2 : R2, c[1] === plans[k][1] ? -R2 : R2, 0];
      const d = (v: Vec3) => dot(v, [c[0] + 0.5, c[1] + 0.5, 0]);
      if (of.length === 2) return split(poly, out(of[0]), d(out(of[0]))).filter((x) => x !== null);
      const v = out(of[0]);
      const face: FaceId = v[0] > 0 ? (v[1] > 0 ? 'U' : 'R') : v[1] > 0 ? 'L' : 'D';
      // What is left of the square sides beside it is a narrow black step.
      const bare = poly.map((f) => (Math.abs(f.n[2]) < 0.5 ? { ...f, tag: CUT } : f));
      return [clip(bare, v, d(v) + out45, ['U', 'R', 'F', 'D', 'L', 'B'].indexOf(face))!];
    });
    const made = own(cells, p.kind, of);
    // The photos have the three-cornered stickers nearly as big as their cells.
    return { ...made, tiles: made.tiles.map((t) => (t.outline.length === 3 ? { ...t, border: SLIM } : t)), hulls: of.map(() => p.cells.flatMap(cornersOf)) };
  });
  const names = shapes.length === 2 ? ['Left', 'Right'] : ['Left', 'Middle', 'Right'];
  return join(shapes.map((s, k): BodyPlan => ({
    prefix: 'abc'[k], title: `${names[k]} ${s}`, centre: add(plans[k], [1.5, 1.5, 1.5]), radius: 1.5 * Math.sqrt(3), grips: layersOf(3),
  })), pieces);
}

const barrels = { kind: 'Joined cubes', look: { ...STICKERS, border: 0.09, corner: 0.075 }, views: DIAGONAL } as const;
const BENJY = [GREEN, ORANGE, WHITE, BLUE, RED, YELLOW];
const CALVIN = [BLUE, RED, WHITE, GREEN, ORANGE, YELLOW];

export const benjyOctagon = (size?: string | null): Draft => ({
  ...barrels, ...row(['barrel', 'barrel'], size ? Number(size) : SLANT), name: 'Benjy Siamese Octagon I', meta: 'Two octagonal 3×3×3s',
  about: 'Benjy\'s pair of eight-sided 3×3×3 barrels joined along one slanted side. The two halves of the joint make one square column, so it moves like the Double Cube I and changes shape as well.',
  colors: BENJY, example: "aU bL aU' bL'",
});
export const octagonCube = (size?: string | null): Draft => ({
  ...barrels, ...row(['barrel', 'cube'], size ? Number(size) : SLANT), name: 'Siamese Octagon-Cube', meta: 'Octagonal 3×3×3 and 3×3×3',
  about: 'An eight-sided 3×3×3 barrel and a 3×3×3 cube that share a column of three cubies. The barrel changes shape when its sides turn, the cube does not.',
  colors: CALVIN, look: { ...barrels.look, border: 0.1 }, example: "aU bL aU' bL'",
});
export const cubeOctagonCube = (size?: string | null): Draft => ({
  ...barrels, ...row(['cube', 'barrel', 'cube'], size ? Number(size) : SLANT), name: 'Siamese Cube-Octagon-Cube', meta: '3×3×3, octagonal 3×3×3, 3×3×3',
  about: 'An eight-sided 3×3×3 barrel between two 3×3×3 cubes. It shares a column of three cubies with each of them, on opposite edges.',
  colors: CALVIN, look: { ...barrels.look, border: 0.1 }, example: "aU bL bR cD",
});
export const octagonCubeOctagon = (size?: string | null): Draft => ({
  ...barrels, ...row(['barrel', 'cube', 'barrel'], size ? Number(size) : SLANT), name: 'Siamese Octagon-Cube-Octagon', meta: 'Octagonal 3×3×3, 3×3×3, octagonal 3×3×3',
  about: 'A 3×3×3 cube between two eight-sided 3×3×3 barrels. It shares a column of three cubies with each of them, on opposite edges.',
  colors: CALVIN, look: { ...barrels.look, border: 0.1 }, example: "aU bL bR cD",
});

// ---------------------------------------------------------------- pyraminxes

const S3 = Math.sqrt(3);
/** Inradius of a tetrahedron with edges of 3; its corners are 3r from the middle. */
const T = Math.sqrt(6) / 4;
const K = Math.sqrt(8) / 3;
type Tip = 'U' | 'L' | 'R' | 'B';
const TIPS: readonly Tip[] = ['U', 'L', 'R', 'B'];
const TOP: Readonly<Record<Tip, Vec3>> = { U: [0, 1, 0], L: [(-K * S3) / 2, -1 / 3, K / 2], R: [(K * S3) / 2, -1 / 3, K / 2], B: [0, -1 / 3, -K] };
const WHERE: Readonly<Record<Tip, string>> = { U: 'top', L: 'left', R: 'right', B: 'back' };

const tipGrips = (): Grip[] => [
  ...TIPS.map((n): Grip => ({ name: n, label: `${WHERE[n]} corner, two layers`, group: '', axis: TOP[n], degrees: 120, region: [[TOP[n], T / 3]] })),
  ...TIPS.map((n): Grip => ({ name: n.toLowerCase(), label: `${WHERE[n]} tip`, group: '', axis: TOP[n], degrees: 120, region: [[TOP[n], (5 * T) / 3]], rank: 1 })),
];

/** Two pyraminxes the same way up. The second is moved so that one small tetrahedron of each is the same. */
function twoPyraminxes(at: Vec3, titles: readonly [string, string]): ReturnType<typeof join> {
  const cut = (c: Vec3): Poly[] => {
    let cells: Poly[] = [between(TIPS.map((t, i) => [scale(TOP[t], -1), T + dot(scale(TOP[t], -1), c), i]))!];
    for (const t of TIPS) for (const d of [T / 3, (5 * T) / 3]) cells = cells.flatMap((p) => split(p, TOP[t], d + dot(TOP[t], c)).filter((x) => x !== null));
    return cells;
  };
  const [a, b] = [cut([0, 0, 0]), cut(at)];
  const same = (p: Poly, q: Poly) => Math.hypot(...sub(middleOf(p), middleOf(q))) < 1e-6;
  const twin = (p: Poly, list: readonly Poly[]) => list.find((q) => same(p, q));
  const joint = a.find((p) => twin(p, b))!;
  const other = twin(joint, b)!;
  // A face shows its colour only where both have it outside.
  const shared = joint.map((f) => ({ ...f, tag: other.find((g) => dot(g.n, f.n) > 0.999)!.tag < 0 ? CUT : f.tag }));
  const kind = (p: Poly) => `${tilesOf(p).length}`;
  const plan = (prefix: string, title: string, centre: Vec3): BodyPlan => ({ prefix, title, centre, radius: 3 * T, grips: tipGrips() });
  return join([plan('a', titles[0], [0, 0, 0]), plan('b', titles[1], at)], [
    own([shared], 'joint', [0, 1]),
    ...a.filter((p) => p !== joint).map((p) => own([p], kind(p), [0])),
    ...b.filter((p) => p !== other).map((p) => own([p], kind(p), [1])),
  ]);
}

const corner = (t: Tip) => scale(TOP[t], 3 * T);
const third = (...list: readonly (readonly [number, Tip])[]): Vec3 => list.map(([k, t]) => scale(corner(t), k / 3)).reduce(add);
const PYRAMINX_LOOK = { ...STICKERS, radius: 0.05, border: 0.075, corner: 0.06 } as const;

export const doublePyraminx1 = (): Draft => ({
  ...twoPyraminxes(third([2, 'R'], [-2, 'L']), ['Left pyraminx', 'Right pyraminx']), name: 'Double Pyraminx V1', kind: 'Joined tetrahedra', meta: 'Two Pyraminxes, one shared tip',
  about: 'Two Pyraminxes that share a tip. Nothing blocks: the corner that holds the shared tip swings the whole other Pyraminx round, and so does the tip alone.',
  colors: ['#d5262f', BLUE, GREEN, YELLOW], look: PYRAMINX_LOOK, example: "aU bL aR' bU",
  views: { corner: { dir: [0.25, 0.35, 1], up: [0, 1, 0] }, face: { dir: scale(TOP.B, -1), up: [0, 1, 0] }, edge: { dir: [0, 0.9, 1], up: [0, 1, -0.9] } },
});

export const doublePyraminx2 = (): Draft => ({
  ...twoPyraminxes(third([2, 'R'], [-1, 'L'], [-1, 'U']), ['First pyraminx', 'Second pyraminx']), name: 'Double Pyraminx V2', kind: 'Joined tetrahedra', meta: 'Two Pyraminxes, a tip shared with an edge',
  about: 'Two Pyraminxes joined where a tip of the first is an edge piece of the second. The first turns freely. The second carries it round on an edge, so two of its corners take the whole first Pyraminx along.',
  colors: ['#d5262f', BLUE, GREEN, YELLOW], look: PYRAMINX_LOOK, example: "aU bL aR' bU",
  views: { corner: { dir: [0.25, 0.35, 1], up: [0, 1, 0] }, face: { dir: scale(TOP.B, -1), up: [0, 1, 0] }, edge: { dir: [0, 0.9, 1], up: [0, 1, -0.9] } },
});

// ---------------------------------------------------------------- megaminxes

/** The depth of the cuts, as on the app's Megaminx, with 1 the faces. */
const DEPTH = 0.68;
const HUES = ['white', 'grey', 'yellow', 'beige', 'purple', 'pink', 'green', 'lime', 'red', 'orange', 'blue', 'sky'] as const;
type Hue = (typeof HUES)[number];
const HEX: Readonly<Record<Hue, string>> = {
  white: '#f3f3f0', grey: '#a9adb5', yellow: '#f5c60c', beige: '#ece08e', purple: '#6a2f97', pink: '#ee79b8', green: '#0f6b4c', lime: '#7fd13b', red: '#c8372f', orange: '#ee8222', blue: '#1b4db3', sky: '#46b4e0',
};
const across = (h: Hue): Hue => HUES[HUES.indexOf(h) ^ 1];
/** Round grey, anticlockwise from outside; the others are across from these. */
const RING: readonly Hue[] = ['pink', 'beige', 'sky', 'orange', 'lime'];
const NORMALS = ((): Readonly<Record<Hue, Vec3>> => {
  const out: Partial<Record<Hue, Vec3>> = { grey: [1, 0, 0], white: [-1, 0, 0] };
  RING.forEach((h, k) => {
    const a = (2 * Math.PI * k) / 5;
    const n = scale([1, 2 * Math.cos(a), 2 * Math.sin(a)], 1 / Math.sqrt(5));
    out[h] = n;
    out[across(h)] = scale(n, -1);
  });
  return out as Record<Hue, Vec3>;
})();
const beside = (a: Hue, b: Hue) => Math.abs(dot(NORMALS[a], NORMALS[b]) - 1 / Math.sqrt(5)) < 1e-6;

interface Minx {
  readonly title: string;
  readonly turn: Mat3;
  readonly centre: Vec3;
  /** Faces taken off, where others are attached. */
  readonly open: readonly Hue[];
}

/** The rotation that takes a to c and b to d. */
function rotation(a: Vec3, b: Vec3, c: Vec3, d: Vec3): Mat3 {
  const frame = (p: Vec3, q: Vec3): Mat3 => {
    const z = normalize(cross(p, q));
    const y = cross(z, p);
    return [p[0], y[0], z[0], p[1], y[1], z[1], p[2], y[2], z[2]];
  };
  return mat3Mul(frame(c, d), mat3Transpose(frame(a, b)));
}

/** Another one on the open face `at` of m, with its own face `by` off; its face `mine` then lies against `yours`, edge to edge. */
function attach(m: Minx, at: Hue, yours: Hue, title: string, by: Hue, mine: Hue): Minx {
  const n = mat3Vec(m.turn, NORMALS[at]);
  const f = mat3Vec(m.turn, NORMALS[yours]);
  const mirrored = sub(f, scale(n, 2 * dot(n, f)));
  return { title, turn: rotation(NORMALS[by], NORMALS[mine], scale(n, -1), mirrored), centre: add(m.centre, scale(n, 2 * DEPTH)), open: [by] };
}

function minxes(list: readonly Minx[]): ReturnType<typeof join> {
  const still = list.map((): Poly[] => []);
  const joints: Joint[] = [];
  const plans = list.map((m, k): BodyPlan => {
    const at = (h: Hue) => mat3Vec(m.turn, NORMALS[h]);
    const beyond = (h: Hue, p: Vec3) => dot(at(h), sub(p, m.centre)) > DEPTH;
    const turns = HUES.filter((h) => !m.open.some((o) => o === h || beside(o, h)));
    let cells: Poly[] = [between(HUES.map((h, i) => [at(h), 1 + dot(at(h), m.centre), i]))!];
    for (const h of HUES) cells = cells.flatMap((c) => split(c, at(h), DEPTH + dot(at(h), m.centre)).filter((x) => x !== null));
    for (const c of cells) {
      const p = middleOf(c);
      if (m.open.some((h) => beyond(h, p))) continue;
      if (turns.some((h) => beyond(h, p))) joints.push(own([c], ['inside', 'centre', 'edge', 'corner'][tilesOf(c).length], [k]));
      else still[k].push(c);
    }
    return {
      prefix: 'abc'[k], title: m.title, centre: m.centre, radius: 1.26,
      grips: turns.map((h): Grip => ({ name: LETTER[h], label: `${h === 'sky' ? 'light blue' : h} face`, group: '', axis: at(h), degrees: 72, region: [[at(h), DEPTH]] })),
    };
  });
  return join(plans, [own(still.flat(), 'joint', list.map((_, k) => k), still.map((s) => s.flatMap(cornersOf))), ...joints]);
}
/** The faces go by their colours. */
const LETTER: Readonly<Record<Hue, string>> = { white: 'W', grey: 'Gy', yellow: 'Y', beige: 'Be', purple: 'Pu', pink: 'Pk', green: 'G', lime: 'Li', red: 'R', orange: 'O', blue: 'B', sky: 'S' };

const MINX_LOOK = { ...STICKERS, radius: 0.03, gap: 0.004, border: 0.046, corner: 0.03, lift: 0.006 } as const;
const minxColors = HUES.map((h) => HEX[h]);
const ALONG = viewsAlong([1, 0, 0], [0, 1, 0], [0, 0, 1], [0.25, 0.3, 1]);

export function doubleMegaminx(): Draft {
  const a: Minx = { title: 'Left megaminx', turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], centre: [0, 0, 0], open: ['grey'] };
  return {
    ...minxes([a, attach(a, 'grey', 'sky', 'Right megaminx', 'grey', 'sky')]), name: 'Double Megaminx', kind: 'Joined megaminxes', meta: 'Two Megaminxes, face to face',
    about: 'Two Megaminxes with one face layer taken off each, attached where the layers were. The five faces round the joint are stuck for good. The other six of each turn, and are named by their colours.',
    colors: minxColors, look: MINX_LOOK, views: ALONG, example: "aR aW' bY bPu2",
  };
}

export function tripleMegaminx(): Draft {
  // The beige and the pink face of the middle one look out between the two others.
  const [be, pk] = [NORMALS.beige, NORMALS.pink];
  const turn = rotation(normalize(add(be, pk)), normalize(sub(be, pk)), [0, 0, 1], [0, 1, 0]);
  const m: Minx = { title: 'Middle megaminx', turn, centre: [0, 0, 0], open: ['grey', 'red'] };
  return {
    ...minxes([attach(m, 'grey', 'beige', 'Left megaminx', 'white', 'purple'), m, attach(m, 'red', 'beige', 'Right megaminx', 'grey', 'sky')]), name: 'Triple Megaminx', kind: 'Joined megaminxes', meta: 'Three Megaminxes, face to face',
    about: 'Three Megaminxes. The middle one lacks two face layers, the outer ones one each, and they are attached where the layers were. Only two faces of the middle one still turn, and six of each outer one.',
    colors: minxColors, look: MINX_LOOK, views: ALONG, example: "aO bLi' cPu cG2",
  };
}
