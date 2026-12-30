/**
 * Duo cubes: a cubic 3×3×5 inside, a 3×3×3 whose two layers on one axis are cut once more. Eight corners and eight edges
 * come in two halves; the other four edges are solid. The thin layers only turn while no solid edge and no half lies
 * across their cut. Where the numbers come from is told in docs/duo-cubes.md; tools/duo measures them on the photos.
 */

import { type Vec3, cross, dot, normalize, scale } from '../puzzle/vec';
import { SILVER, silver } from '../render/silver';
import type { GridModId } from './ids';
import { COLOR, type Cuts, D, type Draft, type Frame, HALF_LAYERS, LETTERS, SIDE_NAMES, SIX, Y, boxBody, gripsOf, neg, rotated, turned } from './kit';
import type { Block, Body, Face, Grip, Look, Triple } from './spec';
import { cylinder, plane } from './surface';

type Axis = 0 | 1 | 2;
/** A piece of the 3×3×3 by its side on every axis: -1, 0 or 1. */
type Cell = Triple;

interface Plan {
  /** The core's axes in the body, right-handed. */
  readonly axes: Frame;
  /** Where the 3×3×3 is cut, and where its layers are cut again. */
  readonly cut: number;
  readonly split: number;
  /** The axis with the thin layers. */
  readonly thin: Axis;
  /** The axis whose layers stand askew, and by how much, from the lowest up. */
  readonly main?: Axis;
  readonly turns?: Triple;
  /** Across which axis a corner or edge is cut in two; null for a solid edge. */
  readonly halves: (c: Cell) => Axis | null;
  /** A groove on a solid edge that looks like such a cut. */
  readonly groove?: (c: Cell) => Axis | null;
}

const CELLS: readonly Cell[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Cell => [x, y, z])));
const size = (c: Cell) => c.filter(Boolean).length;

/** The same puzzle with its axes named by the sides of the body they lie nearest to. */
function named(p: Plan): Plan & { readonly main: Axis; readonly turns: Triple } {
  let best = { score: -Infinity, pick: [] as (readonly [Axis, number])[] };
  for (const i of [0, 1, 2] as const) {
    for (const j of [0, 1, 2] as const) {
      if (i === j) continue;
      const l = (3 - i - j) as Axis;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const z = cross(scale(p.axes[i], a), scale(p.axes[j], b));
        const score = a * p.axes[i][0] + b * p.axes[j][1] + z[2];
        if (score > best.score + 1e-9) best = { score, pick: [[i, a], [j, b], [l, dot(z, p.axes[l]) > 0 ? 1 : -1]] };
      }
    }
  }
  const { pick } = best;
  const now = (k: Axis) => pick.findIndex(([o]) => o === k) as Axis;
  const old = (c: Cell): Cell => {
    const out = [0, 0, 0];
    pick.forEach(([k, s], i) => (out[k] = s * c[i] + 0));
    return out as unknown as Cell;
  };
  const renamed = (f: Plan['halves']): Plan['halves'] => (c) => {
    const k = f(old(c));
    return k === null ? null : now(k);
  };
  const main = p.main ?? 1;
  const [a, b, c] = p.turns ?? [0, 0, 0];
  return {
    ...p,
    axes: pick.map(([k, s]) => scale(p.axes[k], s)) as unknown as Frame,
    thin: now(p.thin),
    main: now(main),
    turns: pick[now(main)][1] < 0 ? [-c, -b, -a] : [a, b, c],
    halves: renamed(p.halves),
    groove: p.groove && renamed(p.groove),
  };
}

/** The pieces and turns of a plan, and the bodies: `bodyOf` says which one a piece is cut out of. */
function duo(plan: Plan, bodies: readonly Body[], bodyOf: (c: Cell) => number = () => 0): Pick<Draft, 'axes' | 'cuts' | 'main' | 'blocks' | 'grips' | 'lead' | 'bodies' | 'thin'> {
  const p = named(plan);
  // The body of a piece is asked for by its place in the plan's own axes.
  const own = (c: Cell): Cell => plan.axes.map((a) => Math.round(c.reduce((s, v, k) => s + v * dot(a, p.axes[k]), 0)) + 0) as unknown as Cell;
  const { cut, split, thin, main, turns } = p;
  const cuts: Cuts = [[-cut, cut], [-cut, cut], [-cut, cut]];
  const all: Body[] = [...bodies];
  const blocks = CELLS.filter(size).flatMap((c): Block[] => {
    const turn = turns[c[main] + 1];
    const lo = c.map((v) => (v < 0 ? -Infinity : v ? cut : -cut)) as unknown as Triple;
    const hi = c.map((v) => (v > 0 ? Infinity : v ? -cut : cut)) as unknown as Triple;
    const by = size(c) === 1 ? (c[thin] ? thin : null) : p.halves(c);
    let body = bodyOf(own(c));
    const line = by === null && size(c) === 2 ? p.groove?.(c) ?? null : null;
    if (line !== null) {
      const n = turn ? turned(p.axes[main], turn, p.axes[line]) : p.axes[line];
      all.push({ ...all[body], faces: grooved(all[body].faces, scale(n, c[line]), split) });
      body = all.length - 1;
    }
    const block = { lo, hi, body, ...(turn ? { turn } : {}) };
    if (by === null) return [block];
    const at = (t: Triple, v: number) => t.map((x, k) => (k === by ? v : x)) as unknown as Triple;
    return c[by] > 0 ? [{ ...block, lo: at(lo, split) }, { ...block, hi: at(hi, split) }] : [{ ...block, hi: at(hi, -split) }, { ...block, lo: at(lo, -split) }];
  });

  const plainGrips = gripsOf(p.axes, cuts);
  const thinGrips = ([1, 0] as const).flatMap((up) =>
    [1, 2].map((n): Grip => {
      const [from, to] = n === 1 ? [split, Infinity] : [cut, split];
      const side = SIDE_NAMES[thin][up];
      return { name: `${n}${LETTERS[thin][up]}`, label: `${n === 1 ? 'outer' : 'inner'} half of the ${side} layer`, group: HALF_LAYERS, k: thin, lo: up ? from : -to, hi: up ? to : -from, axis: up ? p.axes[thin] : neg(p.axes[thin]), degrees: 90 };
    }),
  );
  const odd: Grip[] = [];
  const lead: string[] = [];
  turns.forEach((a, i) => {
    if (!a) return;
    const face = plainGrips.find((g) => g.k === main && (i === 1 ? g.lo < 0 && g.hi > 0 : i ? g.lo > 0 : g.hi < 0))!;
    const name = face.name.toLowerCase();
    odd.push({ ...face, name, group: 'Line up', degrees: Math.abs(a), odd: true });
    // The layer stands `a` counter-clockwise about its axis; back means clockwise seen from that end.
    lead.push(name + (a * dot(face.axis, p.axes[main]) > 0 ? '' : "'"));
  });
  return { axes: p.axes, cuts, main, blocks, grips: [...odd.reverse(), ...plainGrips, ...thinGrips], lead: lead.reverse(), bodies: all, thin: { k: thin, cut: split } };
}

/** Every face in two stickers, parted where a groove runs across a solid piece. */
const grooved = (faces: readonly Face[], n: Vec3, d: number): Face[] =>
  faces.flatMap((f) => [plane(n, d), plane(neg(n), -d)].map((half): Face => ({ ...f, only: [...(f.only ?? []), half] })));

const LOOK: Look = { plastic: '#17181b', border: 0.043, corner: 0.04, round: 0.03, inner: 0.03 };
/** The core of these cubes, 60 mm wide, is cut 10.3 and 20.5 mm from the middle. */
const MM = 1 / 30;
const CORE = { cut: 10.3 * MM, split: 20.5 * MM };
/** Right, left, up, down, front, back. */
const SCHEME = ['#b3202c', '#f47a28', COLOR.white, '#f3d51d', '#54ad2d', '#189fd2'];
const LINK = (href: string, name: string) => `<a href="${href}" target="_blank" rel="noopener">${name}</a>`;
const CUBEIN = (handle: string) => `Modelled on the photos at ${LINK(`https://cubein.cn/products/${handle}`, 'CubeIn')}.`;
const R2 = Math.SQRT1_2;
const frame = (a: Vec3, b: Vec3): Frame => [normalize(a), normalize(b), cross(normalize(a), normalize(b))];

const HOW = 'Inside is a 3×3×5: a 3×3×3 with two layers cut once more. Eight corners and eight edges come in halves, four edges are solid.';
const MIDDLE = (c: Cell, k: Axis) => size(c) === 2 && !c[k];

const PLANS = {
  axis: {
    axes: frame([1, -2, 2], [2, 2, 1]),
    ...CORE,
    thin: 2,
    halves: (c) => (c[2] ? 2 : null),
    groove: (c) => (MIDDLE(c, 2) && c[0] === -c[1] ? 0 : null),
  },
  slice: {
    axes: frame([0.5, R2, 0.5], [1, 0, -1]),
    ...CORE,
    thin: 1,
    halves: (c) => (size(c) === 3 ? 1 : MIDDLE(c, 1) ? null : c[0] ? 0 : 2),
    groove: (c) => (MIDDLE(c, 1) && c[0] === c[2] ? 2 : null),
  },
  trapezoid: {
    axes: frame([0, 1, 0], [1, 0, 1]),
    ...CORE,
    thin: 0,
    main: 1,
    turns: [0, 45, 0],
    halves: (c) => (size(c) === 3 ? 0 : MIDDLE(c, 0) ? null : !c[2] ? 1 : c[0] === c[2] ? 0 : 2),
    groove: (c) => (MIDDLE(c, 0) && c[1] === -c[2] ? 2 : null),
  },
  /** Standing on its long diagonal in a cylinder 57 mm wide and 60 high. */
  cylinder: {
    axes: [0, 1, 2].map((k): Vec3 => [Math.sqrt(2 / 3) * Math.cos(120 * k * D), Math.sqrt(1 / 3), -Math.sqrt(2 / 3) * Math.sin(120 * k * D)]) as unknown as Frame,
    cut: 10.3 / 28.5,
    split: 20.5 / 28.5,
    thin: 2,
    halves: (c) => (c[2] ? 2 : null),
    groove: (c) => (MIDDLE(c, 2) && c[0] === -c[1] ? 1 : null),
  },
} as const satisfies Record<string, Plan>;

/** The Duo Ghost, fitted to its one photo: the core's tilt, its cuts, and the angles of its lowest and highest layer. */
export const GHOST = { tilt: [-2.2785, 1.0686, -0.3915] as Triple, cut: 0.3197, split: 0.6364, turns: [-33.85, 0, 30.84] as Triple };
/** Which way the pieces of the Duo Ghost are cut, as the photo shows it. */
const SEEN: readonly (readonly [Cell, Axis])[] = [
  [[-1, -1, -1], 1], [[1, -1, -1], 2], [[1, -1, 1], 0], [[1, 1, -1], 2], [[1, 1, 1], 2],
  [[-1, -1, 0], 0], [[0, -1, -1], 1], [[1, -1, 0], 1], [[1, 1, 0], 1], [[1, 0, -1], 2], [[1, 0, 1], 0],
];

/** The sides out of sight are filled in: two more cut edges, and three corners in a way that turns can reach. */
export const ghostPlan = (thin: Axis = 1, hidden: Triple = [1, 1, 0]): Plan => {
  const halves = new Map<string, Axis>([...SEEN, [[-1, -1, 1], hidden[0] as Axis], [[-1, 1, -1], hidden[1] as Axis], [[-1, 1, 1], hidden[2] as Axis], [[0, -1, 1], 1], [[0, 1, -1], 1]].map(([c, k]) => [String(c), k as Axis]));
  return { axes: rotated(GHOST.tilt), cut: GHOST.cut, split: GHOST.split, thin, main: 1, turns: GHOST.turns, halves: (c) => halves.get(String(c)) ?? null };
};

const CUBE: Body = { faces: boxBody([1, 1, 1], SIX) };
const HIGH = 60 / 57;
const pillar = (color: number): Body => ({ faces: [{ s: cylinder([0, 0, 0], Y, 1), color }, { s: plane(Y, HIGH), color }, { s: plane(neg(Y), HIGH), color }] });

/** One colour for every piece of the 3×3×3, so its halves match: two tips, all middles and the ring of edges between are red. */
const redOnCylinder = (c: Cell) => {
  const sum = c[0] + c[1] + c[2];
  return size(c) === 1 || Math.abs(sum) === 3 || (size(c) === 2 && sum === 0);
};

export const ghostDraft = (thin?: Axis, hidden?: Triple): Draft => ({
  ...duo(ghostPlan(thin, hidden), [{ faces: boxBody([1, 1, 1]) }]),
  meta: 'A J Lu · 2015',
  about: `A 3×3×5 was scrambled, stopped between two turns and made into a cube again: one colour, solved by shape. ${HOW} What looks solved is in mid-turn, so the small letters have to line the layers up first. Only three sides were ever photographed; how the cuts run on the other three is filled in.`,
  colors: [SILVER],
  look: silver(0.05),
  example: 'r l [R, U]',
  source: `Modelled on the photo at the ${LINK('https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=5316', 'TwistyPuzzles museum')}.`,
});

export const DUOS = {
  'wu-duo-axis-cube-ii': () => ({
    ...duo(PLANS.axis, [CUBE]),
    meta: 'Wu Zhe · Zhecube',
    about: `An Axis Cube with more cuts. ${HOW} Here the half layers turn from the start, and every quarter turn of a side shuts them until the halves lie flat again.`,
    colors: SCHEME,
    look: LOOK,
    example: '[1F, R2]',
    source: CUBEIN('zhecube-duo-axis-ii-wu-zhe-3d-printed-twisty-puzzle'),
  }),
  'wu-duo-trapezoid-edge-cube': () => ({
    ...duo(PLANS.trapezoid, [CUBE]),
    meta: 'Wu Zhe · Zhecube',
    about: `A Fisher Cube whose middle layer stands at 45°, so nothing but the layers across it turns until that one is lined up. ${HOW} All eight cut edges but two lie the wrong way round, which keeps the half layers shut in the solved shape.`,
    colors: SCHEME,
    look: LOOK,
    example: "m' R U",
    source: CUBEIN('zhecube-duo-trapezoid-edge-cube-3d-printed-puzzle'),
  }),
  'wu-duo-slice-cube': () => ({
    ...duo(PLANS.slice, [CUBE]),
    meta: 'Wu Zhe · Zhecube',
    about: `A 3×3×3 leaning two ways in its cube. ${HOW} All eight cut edges lie the wrong way round, which keeps the half layers shut in the solved shape.`,
    colors: SCHEME,
    look: LOOK,
    example: '[R, U]',
    source: CUBEIN('zhecube-duo-slice-cube'),
  }),
  'wu-duo-hexagonal-cylinder': () => ({
    ...duo(PLANS.cylinder, [pillar(0), pillar(1)], (c) => (redOnCylinder(c) ? 0 : 1)),
    meta: 'Wu Zhe · Zhecube',
    about: `A cylinder round the long diagonal of its core. ${HOW} Two colours: both halves of a piece have the same one. The half layers turn from the start, and every quarter turn of a side shuts them until the halves lie flat again.`,
    colors: ['#c01f2b', '#159ad3'],
    look: LOOK,
    example: '[1F, R2]',
    source: CUBEIN('duo-hexagonal-cylinder'),
  }),
  'aj-duo-ghost-cube': () => ghostDraft(),
} satisfies Partial<Record<GridModId, () => Draft>>;
