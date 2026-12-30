/** Octagonal barrels, pyraminxes and megaminxes joined into one. */

import { BLACK, SILVER } from '../../render/silver';
import { type Mat3, type Vec3, add, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type BodyPlan, type Joint, join, layersOf, looseCube } from '../bodies';
import { clear } from '../collide';
import { CUT, JOIN, type Mesher, SEAM, type Poly, between, box, clip, cornersOf, middleOf, roundedPoly, split } from '../geom';
import { CUBE_VIEWS, type Cell, FACES, type FaceId, NORMAL, gridPieces } from '../grids';
import type { Grip, Half, Piece, Tile } from '../spec';
import type { Draft } from './common';
import { SOLID, STICKERS } from './common';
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
/** And of the oblong ones on the slanted sides. */
const WIDE = 0.05;
const slanted = (t: Tile) => Math.abs(cross(t.plane.u, t.plane.v)[0]) > 0.1 && Math.abs(cross(t.plane.u, t.plane.v)[1]) > 0.1;

/** Cubes and barrels in a row from corner to corner. A barrel is a cube without the outer halves of its four upright corner columns. */
function row(shapes: readonly ('cube' | 'barrel')[], size?: string | null): ReturnType<typeof join> {
  const [out45, slim, wide] = size ? size.split(',').map(Number) : [SLANT, SLIM, WIDE];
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
    return { ...made, tiles: made.tiles.map((t) => (t.outline.length === 3 ? { ...t, border: slim } : slanted(t) ? { ...t, border: wide } : t)), hulls: of.map(() => p.cells.flatMap(cornersOf)) };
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
  ...barrels, ...row(['barrel', 'barrel'], size), name: 'Benjy Siamese Octagon I', meta: 'Two octagonal 3×3×3s',
  about: 'Benjy\'s pair of eight-sided 3×3×3 barrels joined along one slanted side. The two halves of the joint make one square column, so it moves like the Double Cube I and changes shape as well.',
  colors: BENJY, example: "aU bL aU' bL'",
});
export const octagonCube = (size?: string | null): Draft => ({
  ...barrels, ...row(['barrel', 'cube'], size), name: 'Siamese Octagon-Cube', meta: 'Octagonal 3×3×3 and 3×3×3',
  about: 'An eight-sided 3×3×3 barrel and a 3×3×3 cube that share a column of three cubies. The barrel changes shape when its sides turn, the cube does not.',
  colors: CALVIN, look: { ...barrels.look, border: 0.1 }, example: "aU bL aU' bL'",
});
export const cubeOctagonCube = (size?: string | null): Draft => ({
  ...barrels, ...row(['cube', 'barrel', 'cube'], size), name: 'Siamese Cube-Octagon-Cube', meta: '3×3×3, octagonal 3×3×3, 3×3×3',
  about: 'An eight-sided 3×3×3 barrel between two 3×3×3 cubes. It shares a column of three cubies with each of them, on opposite edges.',
  colors: CALVIN, look: { ...barrels.look, border: 0.1 }, example: "aU bL bR cD",
});
export const octagonCubeOctagon = (size?: string | null): Draft => ({
  ...barrels, ...row(['barrel', 'cube', 'barrel'], size), name: 'Siamese Octagon-Cube-Octagon', meta: 'Octagonal 3×3×3, 3×3×3, octagonal 3×3×3',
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

const front = scale(TOP.B, -1);
const right = scale(TOP.L, -1);
/** Two sides, one side, and the edge between two. */
const SIDES = {
  corner: { dir: add(front, scale(right, 0.75)), up: [0, 1, 0] }, face: { dir: front, up: [0, 1, 0] }, edge: { dir: add(front, right), up: cross(add(front, right), cross(TOP.B, TOP.L)) },
} as const;
export const doublePyraminx1 = (): Draft => ({
  ...twoPyraminxes(third([2, 'R'], [-2, 'L']), ['Left pyraminx', 'Right pyraminx']), name: 'Double Pyraminx V1', kind: 'Joined tetrahedra', meta: 'Two Pyraminxes, one shared tip',
  about: 'Two Pyraminxes that share a tip. Nothing blocks: the corner that holds the shared tip swings the whole other Pyraminx round, and so does the tip alone.',
  colors: [GREEN, '#d5262f', BLUE, YELLOW], look: PYRAMINX_LOOK, example: "aU bL aR' bU",
  views: SIDES,
});

export const doublePyraminx2 = (): Draft => ({
  ...twoPyraminxes(third([2, 'R'], [-1, 'L'], [-1, 'U']), ['First pyraminx', 'Second pyraminx']), name: 'Double Pyraminx V2', kind: 'Joined tetrahedra', meta: 'Two Pyraminxes, a tip shared with an edge',
  about: 'Two Pyraminxes joined where a tip of the first is an edge piece of the second. The first turns freely. The second carries it round on an edge, so two of its corners take the whole first Pyraminx along.',
  colors: ['#e5482c', YELLOW, BLUE, GREEN], look: PYRAMINX_LOOK, example: "aU bL aR' bU", rule: clear(), oneWay: true,
  views: SIDES,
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
function attach(m: Minx, at: Hue, yours: Hue, title: string, by: Hue, mine: Hue, depth: number): Minx {
  const n = mat3Vec(m.turn, NORMALS[at]);
  const f = mat3Vec(m.turn, NORMALS[yours]);
  const mirrored = sub(f, scale(n, 2 * dot(n, f)));
  return { title, turn: rotation(NORMALS[by], NORMALS[mine], scale(n, -1), mirrored), centre: add(m.centre, scale(n, 2 * depth)), open: [by] };
}

function minxes(list: readonly Minx[], depth: number): ReturnType<typeof join> {
  const still = list.map((): Poly[] => []);
  const joints: Joint[] = [];
  const plans = list.map((m, k): BodyPlan => {
    const at = (h: Hue) => mat3Vec(m.turn, NORMALS[h]);
    const beyond = (h: Hue, p: Vec3) => dot(at(h), sub(p, m.centre)) > depth;
    const turns = HUES.filter((h) => !m.open.some((o) => o === h || beside(o, h)));
    let cells: Poly[] = [between(HUES.map((h, i) => [at(h), 1 + dot(at(h), m.centre), i]))!];
    for (const h of HUES) cells = cells.flatMap((c) => split(c, at(h), depth + dot(at(h), m.centre)).filter((x) => x !== null));
    for (const c of cells) {
      const p = middleOf(c);
      if (m.open.some((h) => beyond(h, p))) continue;
      if (turns.some((h) => beyond(h, p))) joints.push(own([c], ['inside', 'centre', 'edge', 'corner'][tilesOf(c).length], [k]));
      else still[k].push(c);
    }
    return {
      prefix: 'abc'[k], title: m.title, centre: m.centre, radius: 1.26,
      grips: turns.map((h): Grip => ({ name: LETTER[h], label: `${h === 'sky' ? 'light blue' : h} face`, group: '', axis: at(h), degrees: 72, region: [[at(h), depth]] })),
    };
  });
  return join(plans, [own(still.flat(), 'joint', list.map((_, k) => k), still.map((s) => s.flatMap(cornersOf))), ...joints]);
}
/** The faces go by their colours. */
const LETTER: Readonly<Record<Hue, string>> = { white: 'W', grey: 'Gy', yellow: 'Y', beige: 'Be', purple: 'Pu', pink: 'Pk', green: 'G', lime: 'Li', red: 'R', orange: 'O', blue: 'B', sky: 'S' };

const MINX_LOOK = { ...STICKERS, radius: 0.03, gap: 0.004, border: 0.046, corner: 0.03, lift: 0.006 } as const;
const minxColors = HUES.map((h) => HEX[h]);
const ALONG = viewsAlong([1, 0, 0], [0, 1, 0], [0, 0, 1], [0.25, 0.3, 1]);

export function doubleMegaminx(size?: string | null): Draft {
  const plain = size === 'stickerless';
  const depth = size && !plain ? Number(size) : DEPTH;
  const a: Minx = { title: 'Left megaminx', turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], centre: [0, 0, 0], open: ['grey'] };
  return {
    ...minxes([a, attach(a, 'grey', 'sky', 'Right megaminx', 'grey', 'sky', depth)], depth), name: 'Double Megaminx', kind: 'Joined megaminxes', meta: 'Two Megaminxes, face to face',
    about: 'Two Megaminxes with one face layer taken off each, attached where the layers were. The five faces round the joint are stuck for good. The other six of each turn, and are named by their colours.',
    colors: minxColors, look: plain ? { ...SOLID, plastic: '#1c1d20', radius: 0.02, gap: 0.004 } : MINX_LOOK, views: ALONG, example: "aR aW' bY bPu2",
  };
}

export function tripleMegaminx(size?: string | null): Draft {
  const depth = size ? Number(size) : DEPTH;
  // The beige and the pink face of the middle one look out between the two others.
  const [be, pk] = [NORMALS.beige, NORMALS.pink];
  const turn = rotation(normalize(add(be, pk)), normalize(sub(be, pk)), [0, 0, 1], [0, 1, 0]);
  const m: Minx = { title: 'Middle megaminx', turn, centre: [0, 0, 0], open: ['grey', 'red'] };
  return {
    ...minxes([attach(m, 'grey', 'beige', 'Left megaminx', 'white', 'purple', depth), m, attach(m, 'red', 'beige', 'Right megaminx', 'grey', 'sky', depth)], depth), name: 'Triple Megaminx', kind: 'Joined megaminxes', meta: 'Three Megaminxes, face to face',
    about: 'Three Megaminxes. The middle one lacks two face layers, the outer ones one each, and they are attached where the layers were. Only two faces of the middle one still turn, and six of each outer one.',
    colors: minxColors, look: MINX_LOOK, views: ALONG, example: "aO bLi' cPu cG2",
  };
}

// ---------------------------------------------------------------- mirror cubes

/**
 * How far the outer layers of a mirror cube differ from its middle ones, along its three axes. Along the last the thin and the
 * middle layer of one cube are as deep as the thick one of the other: that is how the two fill one box.
 */
const UNEVEN = { side: 1 / 6, long: 1 / 3, deep: 1 / 2 };

/**
 * Two mirror cubes in one box of 3×3×5. In the layer they share each has only its thin and its middle row; its thick row would be
 * where the rows of the other one are, and there, out of sight, they are joined.
 */
function mirrors(shared: 'thin' | 'thick', size?: string | null): Pick<Draft, 'pieces' | 'grips' | 'bodies' | 'balance' | 'middle'> {
  const [side, long] = size ? size.split(',').map(Number) : [UNEVEN.side, UNEVEN.long];
  const thick = shared === 'thick';
  const s = thick ? 1 + long : 1 - long;
  const end = 2 - s;
  // On the photos the wide columns are at the other end in the tall one.
  const x0 = thick ? 1 + side : 1 - side;
  const xs = [0, x0, x0 + 1, 3];
  const w = 1 + UNEVEN.deep;
  type Cuts = readonly [readonly number[], readonly number[], readonly number[]];
  const upper: Cuts = [xs, [0, s, s + 1, s + 1 + end], [0, 2 - w, 3 - w, 3]];
  const lower: Cuts = [xs, [-1 - end, -1, 0, s], [0, w, w + 1, 3]];
  const centre = ([x, y, z]: Cuts): Vec3 => [(x[1] + x[2]) / 2, (y[1] + y[2]) / 2, (z[1] + z[2]) / 2];
  const plan = (prefix: string, title: string, at: Cuts): BodyPlan => {
    const c = centre(at);
    return { prefix, title, centre: c, radius: Math.hypot(...at.map((l, a) => Math.max(c[a] - l[0], l[3] - c[a]))), grips: layersOf(3) };
  };
  const joint: Joint = {
    kind: 'joint', cells: [], tiles: [], hidden: true, of: [0, 1],
    hulls: [cornersOf(box([0, 0, 3 - w], [3, s, 3])), cornersOf(box([0, 0, 0], [3, s, w]))],
    reach: [[1.5, s / 2, 1.5]],
  };
  return join([plan('a', 'Upper cube', upper), plan('b', 'Lower cube', lower)], [
    ...looseCube(upper, 0, () => 0, ([, y, z]) => y === 0 && z === 2),
    ...looseCube(lower, 1, () => 0, ([, y, z]) => y === 2 && z === 0),
    joint,
  ]);
}
const MIRROR = {
  kind: 'Joined mirror cubes', colors: [SILVER], rule: clear(), oneWay: true,
  look: { ...STICKERS, plastic: BLACK, radius: 0.04, border: 0.07, corner: 0.02, silver: true },
  views: { corner: { dir: [-0.9, 0.6, 1], up: [0, 1, 0] }, face: { dir: [0, 0, 1], up: [0, 1, 0] }, edge: { dir: [-1, 0, 1], up: [0, 1, 0] } },
} as const;

export const siameseMirror1 = (size?: string | null): Draft => ({
  ...MIRROR, ...mirrors('thin', size), name: 'CubeTwist Siamese Mirror Cube I', meta: 'Two mirror cubes, a thin shared layer',
  about: 'Two mirror cubes in one box, grown together in a thin layer. Every layer has its own thickness, so the shape changes with each turn. The layers across the box turn at any time; the others only when nothing of the partner is in their way.',
  example: "aU bD' aU' bD",
});
export const siameseMirror2 = (size?: string | null): Draft => ({
  ...MIRROR, ...mirrors('thick', size), name: 'CubeTwist Siamese Mirror Cube II', meta: 'Two mirror cubes, a thick shared layer',
  about: 'Two mirror cubes in one box, grown together in a thick layer. Every layer has its own thickness, so the shape changes with each turn. The layers across the box turn at any time; the others only when nothing of the partner is in their way.',
  example: "aU bD' aU' bD",
});

// ---------------------------------------------------------------- 4×4×4 with a 3×3×3 in it

/** The cuts of the Overlapping Cube, whose outside lies at 2: a 5×5×5 with outer layers half as thick again as the others. */
const THIRD = 1 / 3;
export const OVERLAP_LINE = [-2, -1, -THIRD, THIRD, 1, 2] as const;
/** How many outer layers a cell lies in: 1 centre, 2 edge, 3 corner. */
export const layersIn = (c: Cell): number => c.filter((x) => x === 0 || x === 4).length;
/** Only what lies on the outside of the cube is coloured. */
export const outsideOnly = (p: Poly): Poly => p.map((f) => (f.tag >= 0 && Math.abs(f.d - 2) > 1e-6 ? { ...f, tag: CUT } : f));

/**
 * An edge as long as those of a 4×4×4: it reaches to the middle of its side. There its back is hollow, clear of the middle layer
 * when that one turns. The hollow is made of flat wedges.
 */
export function hollowEdge(c: Cell, wedges: number): { readonly cells: readonly Poly[]; readonly web: Poly | null } {
  const line = OVERLAP_LINE;
  const a = c.findIndex((x) => x === 1 || x === 3);
  const sign = c[a] === 3 ? 1 : -1;
  const lo = c.map((x, i) => (i === a ? (sign > 0 ? 0 : -1) : line[x])) as unknown as Vec3;
  const hi = c.map((x, i) => (i === a ? (sign > 0 ? 1 : 0) : line[x + 1])) as unknown as Vec3;
  const whole = box(lo, hi, (['R', 'L', 'U', 'D', 'F', 'B'] as const).map((f) => (c.some((x, i) => i !== a && NORMAL[f][i] === (x === 4 ? 1 : -1)) ? FACES.indexOf(f) : CUT)));
  const out = [0, 1, 2].map((i) => (i === a ? 0 : c[i] === 4 ? 1 : -1)) as unknown as Vec3;
  const along = [0, 1, 2].map((i) => (i === a ? sign : 0)) as unknown as Vec3;
  const back = clip(clip(whole, scale(out, R2), 3 * R2, JOIN)!, scale(along, -1), -THIRD)!.map((f) => (f.tag >= 0 ? { ...f, tag: CUT } : f));
  // In front it lies outside the circle that the corners of the centres sweep. A few wedges about the axis
  // follow that circle, the outer ones right from the edge of the centres.
  const [p1, p2] = [0, 1, 2].filter((i) => i !== a).map((i) => [0, 1, 2].map((k) => (k === i ? out[i] : 0)) as unknown as Vec3);
  const at = (angle: number, turn = 0): Vec3 => add(scale(p1, Math.cos(angle + turn)), scale(p2, Math.sin(angle + turn)));
  const from = Math.atan(0.5);
  const wide = (Math.PI / 2 - 2 * from) / wedges;
  const front = Array.from({ length: wedges }, (_, k) => {
    const [lo, hi] = [from + k * wide, from + (k + 1) * wide];
    let cell: Poly | null = clip(clip(whole, scale(out, -R2), -3 * R2, JOIN)!, scale(at(k < wedges / 2 ? lo : hi), -1), -Math.sqrt(5), CUT);
    if (cell && k > 0) cell = clip(cell, at(lo, -Math.PI / 2), 0, SEAM);
    if (cell && k < wedges - 1) cell = clip(cell, at(hi, Math.PI / 2), 0, SEAM);
    return cell;
  }).filter((c) => c !== null);
  // A thin web that closes the hollow.
  const web = [[scale(out, R2), 3 * R2 + 0.03], [p1, 1.94], [p2, 1.94]].reduce<Poly | null>((q, [n, d]) => q && clip(q, n as Vec3, d as number), clip(whole, scale(out, -R2), -3 * R2));
  return { cells: [...front, back], web };
}

/** Every layer by itself: faces, inner layers and middle layers. */
export function overlapGrips(): Grip[] {
  const half = (f: FaceId, from: number, to?: number): Half[] => [[NORMAL[f], from], ...(to === undefined ? [] : [[scale(NORMAL[f], -1), -to] as Half])];
  const side: Readonly<Record<FaceId, string>> = { R: 'right', L: 'left', U: 'top', D: 'bottom', F: 'front', B: 'back' };
  const order: readonly FaceId[] = ['R', 'L', 'U', 'D', 'F', 'B'];
  return [
    ...order.map((f): Grip => ({ name: f, label: `${side[f]} face`, group: 'Faces', axis: NORMAL[f], degrees: 90, region: half(f, 1) })),
    ...order.map((f): Grip => ({ name: `2${f}`, label: `second layer from the ${side[f]}`, group: 'Inner layers', axis: NORMAL[f], degrees: 90, region: half(f, THIRD, 1) })),
    ...([['M', 'L'], ['E', 'D'], ['S', 'F']] as const).map(([name, f]): Grip => ({ name, label: 'middle layer', group: 'Middle layers', axis: NORMAL[f], degrees: 90, region: half(f, -THIRD, THIRD) })),
  ];
}

/** Tony Fisher's Overlapping Cube: a 5×5×5 without the middle edges. Its other edges are as long as those of a 4×4×4. */
export function overlappingCube(): Draft {
  const pieces = gridPieces({ at: [OVERLAP_LINE, OVERLAP_LINE, OVERLAP_LINE], without: (c) => layersIn(c) === 2 && c.includes(2) }).map((p): Piece => {
    const n = layersIn(p.own[0]);
    const kind = ['inside', 'centre', 'edge', 'corner'][n];
    if (n !== 2) return { ...p, kind, hidden: !n, tiles: [], cells: p.cells.map(outsideOnly) };
    const { cells, web } = hollowEdge(p.own[0], 4);
    // The web is only drawn, so that no light falls through.
    const solid = (m: Mesher) => web && roundedPoly(m, web, { gap: 0.002, radius: 0.002 }, () => -1);
    return { kind, solid, tiles: [], cells, hull: cornersOf(p.cells[0]), own: p.own } as Piece;
  });
  const grips = overlapGrips();
  return {
    name: 'Tony Overlapping Cube', kind: 'Overlapping cube', meta: '4×4×4 with 3×3 centres, 86 pieces',
    about: 'Tony Fisher\'s cube with the corners and edges of a 4×4×4 and nine centres on every side, as if a 3×3×3 stuck out of its middle. Inside it is a 5×5×5 without middle edges: the narrow middle layers turn centres only.',
    colors: ['#fb8a1e', '#1f7fd6', '#f2f0ec', '#e5333a', '#2cb34a', '#f7dc12'], look: { ...SOLID, plastic: '#1c1d20', radius: 0.04, gap: 0.006 }, views: CUBE_VIEWS,
    pieces, grips, example: 'M2 E2 S2',
  };
}
