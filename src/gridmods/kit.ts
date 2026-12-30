/** What the puzzles of specs.ts and twos.ts are put together from. Lengths are in units of half the body's width. */

import { type Vec3, axisAngleMat3, cross, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { frameOf } from './model';
import type { Block, Face, Grip, Look, Spec, Triple } from './spec';
import { type Surf, plane, puffed } from './surface';

export const X: Vec3 = [1, 0, 0];
export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];
export const SIDES: readonly Vec3[] = [X, [-1, 0, 0], Y, [0, -1, 0], Z, [0, 0, -1]];
export const D = Math.PI / 180;
export const neg = (v: Vec3): Vec3 => scale(v, -1);
/** The twelve edges of a cube: along `a`, the k-th axis, between the sides `u` and a × u. */
export const EDGES: readonly { readonly a: Vec3; readonly u: Vec3; readonly k: number }[] = [X, Y, Z].flatMap((a, k, all) => all.filter((_, i) => i !== k).flatMap((v) => [v, neg(v)]).map((u) => ({ a, u, k })));
export const turned = (axis: Vec3, degrees: number, v: Vec3): Vec3 => mat3Vec(axisAngleMat3(normalize(axis), degrees * D), v);
/** The direction at an azimuth from the front round to the right, and a height. */
export const look = (azimuth: number, elevation: number): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

export type Views = Spec['views'];
export type Frame = readonly [Vec3, Vec3, Vec3];
export type Cuts = Spec['cuts'];

export const BOX_VIEWS: Views = {
  corner: { dir: look(38, 24), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: look(0, 45), up: Y },
};
/** For bodies whose upright edges matter more than the slanted one over the front. */
export const TALL_VIEWS: Views = { ...BOX_VIEWS, edge: { dir: look(45, 0), up: Y } };

export const STRAIGHT: Frame = [X, Y, Z];
export const about = (axis: Vec3, degrees: number): Frame => [turned(axis, degrees, X), turned(axis, degrees, Y), turned(axis, degrees, Z)];
export const FISHER = about(Y, -45);
/** The axes turned by a rotation vector. */
export const rotated = (r: Triple): Frame => about(r, length(r) / D);

/** n even layers of thickness u, the outer ones open. */
export const even = (n: number, u: number): number[] => Array.from({ length: n - 1 }, (_, i) => (i - (n - 2) / 2) * u);
export const cube = (n: number, u: number): Cuts => [even(n, u), even(n, u), even(n, u)];
export const times = (u: number, ...list: number[]): number[] => list.map((v) => v * u);

// ---------------------------------------------------------------------------------------------------------- bodies

/** A box by half its sizes, seen from the mechanism's centre c. Colours: right, left, up, down, front, back. */
export function boxBody(half: Triple, colors: readonly number[] = [0, 0, 0, 0, 0, 0], c: Triple = [0, 0, 0]): Face[] {
  return SIDES.map((n, i) => ({ s: plane(n, half[i >> 1] - dot(n, c)), color: colors[i] }));
}
export const SIX = [0, 1, 2, 3, 4, 5] as const;

export const TETRA: readonly Vec3[] = ([[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]] as Vec3[]).map(normalize);
/** A surface shared by several colours: each has it where its own direction is the nearest. */
export const shared = (s: Surf, dirs: readonly Vec3[], colors: readonly number[]): Face[] =>
  dirs.map((to, i) => ({ s, color: colors[i], to, only: dirs.filter((o) => o !== to).map((o) => plane(sub(o, to))) }));
/** The domed tetrahedron: h from its middle to a face, m and ball as in surface.ts. */
export const morphix = (h: number, m: number, limit: number, colors: readonly number[]): Face[] =>
  shared(puffed(TETRA.map((n) => scale(n, 1 / h)), m, limit), TETRA, colors);

// ------------------------------------------------------------------------------------------------- layers and turns

export const LETTERS = [['L', 'R'], ['D', 'U'], ['B', 'F']] as const;
export const MIDDLES = ['M', 'E', 'S'] as const;
export const SIDE_NAMES = [['left', 'right'], ['bottom', 'top'], ['back', 'front']] as const;
export const GROUPS = ['Left & right', 'Up & down', 'Front & back'] as const;
/** The heading over the turns of half a layer (duos.ts). */
export const HALF_LAYERS = 'Half layers';
export const nth = (i: number): string => ['', '2nd ', '3rd ', '4th ', '5th '][i];

/** The layers between two cuts of an axis, from the lowest up. */
export const slabs = (cuts: readonly number[]): [number, number][] => [-Infinity, ...cuts].map((lo, i) => [lo, cuts[i] ?? Infinity]);

export interface Turning {
  /** Quarter turns by themselves, or half turns only, for each axis. */
  readonly degrees?: Triple;
  /** Turns of all the layers beyond a cut: a bandaged puzzle often allows these where a single layer is stuck. */
  readonly wide?: boolean;
  /** Cuts that pieces are glued across; no layer ends there alone, but turns may open them. */
  readonly within?: (k: 0 | 1 | 2) => readonly number[];
}

export const layerName = (k: 0 | 1 | 2, i: number, n: number): { name: string; up: 0 | 1; deep: number } => {
  if (n % 2 && i === (n - 1) / 2) return { name: MIDDLES[k], up: k === 2 ? 1 : 0, deep: -1 };
  const up = i >= n / 2 ? 1 : 0;
  const deep = up ? n - 1 - i : i;
  return { name: `${deep ? deep + 1 : ''}${LETTERS[k][up]}`, up, deep };
};

export function gripsOf(axes: Frame, cuts: Cuts, { degrees = [90, 90, 90], wide = false, within }: Turning = {}): Grip[] {
  const out: Grip[] = [];
  ([1, 0, 2] as const).forEach((k) => {
    const all = within ? within(k) : cuts[k];
    const n = all.length + 1;
    const list = slabs(all).map(([lo, hi], i): Grip & { rank: number } => {
      const { name, up, deep } = layerName(k, i, n);
      const label = deep < 0 ? 'middle layer' : deep ? `${nth(deep)}layer from the ${SIDE_NAMES[k][up]}` : `${SIDE_NAMES[k][up]} layer`;
      return { name, label, group: GROUPS[k], k, lo, hi, axis: up ? axes[k] : neg(axes[k]), degrees: degrees[k], rank: deep < 0 ? 99 : deep + (up ? 0 : 50) };
    });
    out.push(...list.sort((a, b) => a.rank - b.rank).map(({ rank: _, ...g }) => g));
    if (!wide) return;
    // Beyond a cut that is not the outermost: seen from the side with fewer layers.
    for (const up of [1, 0] as const) {
      for (let deep = 1; deep < n / 2; deep++) {
        const cut = up ? all[n - 2 - deep] : all[deep];
        out.push({ name: `${deep + 1}${LETTERS[k][up]}w`, label: `${deep + 1} ${SIDE_NAMES[k][up]} layers`, group: 'Several layers', k, lo: up ? cut : -Infinity, hi: up ? Infinity : cut, axis: up ? axes[k] : neg(axes[k]), degrees: degrees[k], wide: true });
      }
    }
  });
  return out.sort((a, b) => Number(!!a.wide) - Number(!!b.wide));
}

/** Every cell of a grid as a block. */
export function cells(cuts: Cuts, body: number | ((x: number, y: number, z: number) => number | null) = 0, turns: readonly number[] = [], main: 0 | 1 | 2 = 1): Block[] {
  const [xs, ys, zs] = cuts.map(slabs);
  return xs.flatMap((x, i) =>
    ys.flatMap((y, j) =>
      zs.flatMap((z, l): Block[] => {
        const b = typeof body === 'number' ? body : body(i, j, l);
        if (b === null) return [];
        const turn = turns[[i, j, l][main]];
        return [{ lo: [x[0], y[0], z[0]], hi: [x[1], y[1], z[1]], body: b, ...(turn ? { turn } : {}) }];
      }),
    ),
  );
}

/**
 * Layers that stand askew by `turns` (counter-clockwise about the main axis, from the lowest layer up). The frame is
 * laid along the layer that leaves the others the least to turn; the lead lines them up. `fold`: the layers look the
 * same again after so many degrees.
 */
export function askew(axes: Frame, cuts: Cuts, main: 0 | 1 | 2, turns: readonly number[], fold = 90, turning: Turning = {}): Pick<Spec, 'axes' | 'cuts' | 'main' | 'blocks' | 'grips' | 'lead'> {
  const near = (a: number) => a - fold * Math.round(a / fold - 1e-9);
  const rel = (ref: number) => turns.map((t) => near(t - ref));
  const cost = (ref: number) => Math.max(...rel(ref).map(Math.abs)) + 1e-3 * rel(ref).filter((a) => Math.abs(a) > 1e-6).length;
  const ref = [...turns].reverse().reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
  const frame = frameOf({ axes, main }, ref) as Frame;
  const own = rel(ref).map((a) => (Math.abs(a) < 1e-6 ? 0 : a));
  const grips = gripsOf(frame, cuts, turning);
  const lead: string[] = [];
  const odd: Grip[] = [];
  own.forEach((a, i) => {
    if (!a) return;
    const { name, up } = layerName(main, i, own.length);
    const back = up ? a < 0 : a > 0;
    if (Math.abs(Math.abs(a) - (turning.degrees?.[main] ?? 90)) < 1e-6) {
      lead.push(name + (back ? "'" : ''));
      return;
    }
    const plain = grips.find((g) => g.name === name)!;
    odd.push({ ...plain, name: name.toLowerCase(), group: 'Line up', degrees: Math.abs(a), odd: true });
    lead.push(name.toLowerCase() + (back ? "'" : ''));
  });
  return { axes: frame, cuts, main, blocks: cells(cuts, 0, own, main), grips: [...odd.reverse(), ...grips], lead: lead.reverse() };
}

/** Names a tilted mechanism's axes by the body's sides they lie nearest to. */
export function settled(old: Frame, cuts: Cuts, main: 0 | 1 | 2, turns: readonly number[]): { axes: Frame; cuts: Cuts; main: 0 | 1 | 2; turns: number[] } {
  let best: { pick: readonly [number, number][]; score: number } | null = null;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (i === j) continue;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = scale(old[i], a);
        const y = scale(old[j], b);
        const z = cross(x, y);
        const l = 3 - i - j;
        const score = x[0] + y[1] + z[2];
        if (!best || score > best.score) best = { pick: [[i, a], [j, b], [l, dot(z, old[l]) > 0 ? 1 : -1]], score };
      }
    }
  }
  const { pick } = best!;
  const at = pick.findIndex(([k]) => k === main) as 0 | 1 | 2;
  const over = pick[at][1] < 0;
  const flip = (list: readonly number[], s: number) => (s < 0 ? list.map((v) => -v).reverse() : [...list]);
  return {
    axes: pick.map(([k, s]) => scale(old[k], s)) as unknown as Frame,
    cuts: pick.map(([k, s]) => flip(cuts[k], s)) as unknown as Cuts,
    main: at,
    turns: over ? turns.map((t) => -t).reverse() : [...turns],
  };
}

// ---------------------------------------------------------------------------------------------------------- looks

export const COLOR = { white: '#ecebe6', yellow: '#f0d021', red: '#c4202b', orange: '#f07c1f', blue: '#1687c9', green: '#1e9c42', silver: '#c3c6cb', foil: '#dfe1e4' };
/** Right, left, up, down, front, back. */
export const CALVIN = [COLOR.blue, COLOR.green, COLOR.orange, COLOR.red, COLOR.white, COLOR.yellow];
export const sticker = (border: number, corner = 0.035, round = 0.026): Look => ({ plastic: '#17181b', border, corner, round });
export const foil = (border: number, corner = 0.03, round = 0.022): Look => ({ ...sticker(border, corner, round), metal: true });
export const bare = (round = 0.035): Look => ({ plastic: '#23252a', border: 0, corner: 0, round, skin: 'paint' });

export type Draft = Omit<Spec, 'id' | 'name' | 'recipe' | 'kind' | 'views' | 'scramble' | 'lead' | 'middle' | 'main' | 'axes'> & Partial<Pick<Spec, 'views' | 'scramble' | 'lead' | 'middle' | 'main' | 'axes'>> & {
  /** Where the photos are, if not at TheCubicle. */
  readonly source?: string;
};

export const LEADS = 'In the solved shape the layers stand askew, so nothing else can turn until the small letters have lined them up.';
export const SHOP = (handle: string, name = 'TheCubicle') => `Modelled on the photo${name === 'TheCubicle' ? '' : 's'} at <a href="https://www.thecubicle.com/products/${handle}" target="_blank" rel="noopener">TheCubicle</a>.`;

/** An n-layer cube mechanism in one body. */
export const plain = (axes: Frame, cuts: Cuts, turning?: Turning): Pick<Draft, 'axes' | 'cuts' | 'blocks' | 'grips'> => ({ axes, cuts, blocks: cells(cuts), grips: gripsOf(axes, cuts, turning) });
