/**
 * DaYan and mf8's Bermuda Megaminxes. Straight lines and lines turned by 36 degrees cross a side's edges in the same points, so a
 * side can have lines at any of ten directions round its middle: the even ones are the neighbours' cuts, the odd ones the same
 * cuts turned by 36 degrees about the side. A neighbour turns only where it finds a line of its own direction. Which side has
 * which lines is read off mf8's printed nets (tools/bermudaminx/nets.py).
 */

import { type Vec3, IDENTITY3, add, axisAngleMat3, cross, dot, mat3Vec, normalize, scale } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, D, Y, grip } from '../kit';
import type { Cut } from '../spec';
import { type Surf, ball, gap } from '../surface';
import { DODECA } from './hollow';

/**
 * The cut under a side is part of a ball. `bend` is 1 / its radius, fitted to the eight photos (tools/bermudaminx/fit.py: 0.63 with
 * the depth free, golden.py: 0.475 with it tied); the depth follows, for the lines must cross an edge at the golden points.
 */
export const BERMUDA_MINX = { bend: 0.475 };

/** Sides are 1 from the middle. An edge between two sides, and on it the point `T` from its middle where lines cross. */
const GOLDEN = (Math.sqrt(5) - 1) / 2;
const T = ((GOLDEN - Math.cos(72 * D)) / Math.sin(72 * D)) * GOLDEN;
const NAMES = DODECA.map((f) => f.name);
const axisOf = (name: string): Vec3 => DODECA[NAMES.indexOf(name)].n;
/** Where the ball round an axis has its lowest point: it goes through the crossing `T` on the edge between two other sides. */
export function cutDepth(bend = BERMUDA_MINX.bend): number {
  const [u, f, l] = ['U', 'F', 'L'].map(axisOf);
  const middle = scale(add(u, f), 1 / (1 + dot(u, f)));
  const along = normalize(cross(f, u));
  const p = add(middle, scale(along, T * Math.sign(dot(along, l))));
  const h = dot(p, l);
  return h + Math.sqrt(1 / bend ** 2 - (dot(p, p) - h * h)) - 1 / bend;
}
/** The lines of the sides that differ from a Megaminx: towards a neighbour, or (`A/B`) towards the corner between two. */
type Plan = Readonly<Record<string, string>>;

const layer = (n: Vec3): Surf => {
  const r = 1 / BERMUDA_MINX.bend;
  return ball(scale(n, cutDepth() + r), r);
};

/** The ten directions round a side, as axes: a neighbour's, or a neighbour's turned by 36 degrees about the side. */
function round(side: string): { readonly name: string; readonly n: Vec3 }[] {
  const s = axisOf(side);
  const first = DODECA.find((f) => Math.abs(dot(f.n, s) - 1 / Math.sqrt(5)) < 1e-6)!.n;
  const all = Array.from({ length: 10 }, (_, k) => mat3Vec(axisAngleMat3(s, -36 * k * D), first));
  const neighbour = (k: number) => DODECA.find((f) => dot(f.n, all[(k + 10) % 10]) > 0.9999)!.name;
  return all.map((n, k) => (k % 2 ? { name: `${neighbour(k - 1)}/${neighbour(k + 1)}`, n } : { name: neighbour(k), n: axisOf(neighbour(k)) }));
}

interface Odd {
  readonly name: string;
  readonly n: Vec3;
  readonly dirs: readonly { readonly name: string; readonly n: Vec3; readonly s: Surf }[];
  /** Whether there is a line of the middle at each direction. */
  readonly on: readonly boolean[];
}

function cutsFor(plan: Plan): Cut[] {
  const odd = Object.entries(plan).map(([name, text]): Odd => {
    const lines = text.split(' ');
    const dirs = round(name).map((d) => ({ ...d, s: layer(d.n) }));
    if (lines.some((l) => !dirs.some((d) => d.name === l))) throw new Error(`${name}: ${text}`);
    return { name, n: axisOf(name), dirs, on: dirs.map((d) => lines.includes(d.name)) };
  });
  const own = new Map(NAMES.map((name) => [name, layer(axisOf(name))]));
  const beyond = (name: string, p: Vec3) => gap(own.get(name)!, p) < 0;
  /** In a side's layer, unless that ends before the middle of an odd neighbour that has no line towards it. */
  const isIn = (side: string, p: Vec3) => beyond(side, p) && !odd.some((o) => o.name !== side && beyond(o.name, p) && o.dirs.some((d, k) => d.name === side && !there(o, k, p)));
  /** Whether a side's line at a direction reaches a point of its layer: the lines round the middle do, and beyond each the next but one, which ends its edge piece. */
  const there = (o: Odd, k: number, p: Vec3) => o.on[k] || [k + 2, k + 8].some((j) => o.on[j % 10] && gap(o.dirs[j % 10].s, p) < 0);
  return [
    ...DODECA.map(({ name }): Cut => ({ s: own.get(name)!, where: (p) => !odd.some((o) => o.name !== name && isIn(o.name, p) && o.dirs.some((d, k) => d.name === name && !there(o, k, p))) })),
    ...odd.flatMap((o) => o.dirs.flatMap((d, k): Cut[] => (k % 2 && [k, k + 2, k + 8].some((j) => o.on[j % 10]) ? [{ s: d.s, where: (p) => isIn(o.name, p) && there(o, k, p) }] : []))),
  ];
}

const HUES = ['white', 'green', 'red', 'blue', 'yellow', 'purple', 'grey', 'cream', 'pink', 'light green', 'orange', 'light blue'];
/** In the order U F R BR BL L D DR DBR B DBL DL. */
const COLORS = ['#f4f4f3', '#1f7a4d', '#a3222e', '#3b52a8', '#f0b92a', '#5f3a93', '#70777c', '#f5e39c', '#ee86bd', '#7cc142', '#f4732a', '#74c3ea'];
const ORDER = ['U', 'F', 'R', 'BR', 'BL', 'L', 'D', 'DR', 'DBR', 'B', 'DBL', 'DL'];

function planet(name: string, plan: Plan, meta: string, example: string): Draft {
  return {
    name: `Bermuda Megaminx · ${name}`, kind: 'Bermuda Megaminx', meta: `DaYan + mf8 · 80 mm · ${meta}`, example,
    about: 'A Megaminx with odd middles: turned pentagons, rhombi and trapezoids. A side only turns where all its neighbours have a line along the edge they share, so the odd sides have to be turned by 36 degrees to let the others go.',
    body: DODECA.map(({ n }, i) => ({ s: { kind: 'plane', n, d: 1 }, color: i })),
    colors: NAMES.map((n) => COLORS[ORDER.indexOf(n)]),
    group: [IDENTITY3],
    views: { corner: { dir: normalize([0.34, 0.62, 1]), up: Y }, face: { dir: axisOf('F'), up: Y }, edge: { dir: normalize(add(axisOf('U'), axisOf('F'))), up: Y } },
    cuts: cutsFor(plan),
    grips: DODECA.map(({ name: side, n }) => grip(side, `${HUES[ORDER.indexOf(side)]} side, ${plan[side] ? 36 : 72}°`, 'Sides', n, [[layer(n), -1]], plan[side] ? 36 : 72)),
    look: { plastic: BLACK, border: 0.03, corner: 0.03, round: 0.014, ridge: 0.026 },
    // Several lines meet in one point of an edge and part again just round it; the specks between them (at most 5 of 24000 rays) are no pieces.
    bandaged: true, shifts: true, crumb: 4e-4, scramble: 80, spread: true,
  };
}

/** Turned pentagon, rhombus and trapezoid middles; the planets by how many of each. */
export const BERMUDA_MINXES: Family = {
  'dayan-bermuda-megaminx-mercury': () => planet('Mercury', { F: 'U/R R/DR DR/DL DL/L L/U', R: 'BR/DBR DBR/DR F U', BR: 'B/DBR R U/BL BL/B', BL: 'BR U L/DBL DBL/B', L: 'BL U F DL/DBL', D: 'DBL/DL DL/DR DR/DBR DBR/B B/DBL' }, '6 odd middles', 'F D'),
  'dayan-bermuda-megaminx-venus': () => planet('Venus', { U: 'F/L L/BL BR R', DR: 'R DBR D/DL F', DBR: 'R/BR BR/B B/D D/DR DR/R', DBL: 'D/B B/BL BL/L L/DL DL/D' }, '4 odd middles', 'U DBR'),
  'dayan-bermuda-megaminx-earth': () => planet('Earth', { U: 'F/L BL BR R', BR: 'B/DBR DBR/R U BL', D: 'DBL/DL DR DBR B', DL: 'D DBL L/F F/DR' }, '4 odd middles', 'U D'),
  'dayan-bermuda-megaminx-mars': () => planet('Mars', { U: 'F/L L/BL BL/BR BR/R R/F', R: 'BR/DBR DR F U', BL: 'BR U L/DBL DBL/B', D: 'DBL/DL DL/DR DR/DBR DBR/B B/DBL', DR: 'R/DBR D DL F/R', DBL: 'D B BL L/DL' }, '6 odd middles', 'U D'),
  'dayan-bermuda-megaminx-jupiter': () => planet('Jupiter', { R: 'BR/DBR DBR/DR DR/F F/U U/BR', L: 'BL/U F DL DBL', D: 'DBL/DL DL/DR DR/DBR DBR/B B/DBL', DR: 'R DBR D DL/F', B: 'DBR BR/BL BL/DBL D', DL: 'DR D DBL/L L/F' }, '6 odd middles', 'R D'),
  'dayan-bermuda-megaminx-saturn': () => planet('Saturn', { U: 'F/L L/BL BR R', B: 'DBR/BR BR/BL BL/DBL DBL/D D/DBR', DL: 'DR D/DBL DBL/L L/F' }, '3 odd middles', 'R U'),
  'dayan-bermuda-megaminx-uranus': () => planet('Uranus', { U: 'F/L BL BR R', BR: 'B/DBR DBR/R U BL', D: 'DBL/DL DR DBR B/DBL', DBR: 'BR B D DR/R' }, '4 odd middles', 'BL U'),
  'dayan-bermuda-megaminx-neptune': () => planet('Neptune', { U: 'F/L L/BL BL/BR BR/R R/F', BL: 'BR U L/DBL DBL/B', L: 'BL U F/DL DBL', D: 'DBL/DL DL/DR DR/DBR DBR/B B/DBL', DR: 'DBR D DL/F F/R', DBR: 'R/BR B D DR' }, '6 odd middles', 'U D'),
};
