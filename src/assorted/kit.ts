/** What the puzzles' descriptions share: directions, colours, looks and the usual layers. */

import { type Mat3, type Vec3, IDENTITY3, add, axisAngleMat3, mat3Equal, mat3Mul, mat3Vec, normalize } from '../puzzle/vec';
import type { AssortedId } from './ids';
import type { Cut, Face, Grip, Look, Spec } from './spec';
import { type Surf, gap, plane } from './surface';

/** A spec without its id, kept under it in the family's list. */
export type Draft = Omit<Spec, 'id'>;
export type Family = Partial<Record<AssortedId, () => Draft>>;

export const D = Math.PI / 180;
export const S3 = Math.sqrt(3);
export const X: Vec3 = [1, 0, 0];
export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];
export const neg = (v: Vec3): Vec3 => [-v[0] || 0, -v[1] || 0, -v[2] || 0];
export const aim = (azimuth: number, elevation = 0): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

/** Every rotation some of them make together. */
export function groupOf(gens: readonly Mat3[]): Mat3[] {
  const all: Mat3[] = [IDENTITY3];
  for (let i = 0; i < all.length; i++) {
    for (const g of gens) {
      const m = mat3Mul(g, all[i]);
      if (!all.some((q) => mat3Equal(q, m, 1e-6))) all.push(m);
    }
  }
  return all;
}
/** The 24 rotations of the cube, and the 12 that keep every other corner. */
export const CUBE_GROUP = groupOf([axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 90 * D)]);
export const TETRA_GROUP = groupOf([axisAngleMat3(Y, 180 * D), axisAngleMat3(normalize([1, 1, 1]), 120 * D)]);

export type Region = Grip['region'];
export const grip = (name: string, label: string, group: string, axis: Vec3, region: Region, degrees: number, rank = 1, hold?: Region): Grip => ({ name, label, group, axis: normalize(axis), region, degrees, rank, ...(hold ? { hold } : {}) });

export const FACES = [
  { name: 'U', label: 'top', n: Y },
  { name: 'D', label: 'bottom', n: neg(Y) },
  { name: 'F', label: 'front', n: Z },
  { name: 'B', label: 'back', n: neg(Z) },
  { name: 'R', label: 'right', n: X },
  { name: 'L', label: 'left', n: neg(X) },
] as const;
export const at = (name: string): Vec3 => [...name].reduce((v, c) => add(v, FACES.find((f) => f.name === c)!.n), [0, 0, 0] as Vec3);
export const word = (name: string): string => [...name].map((c) => FACES.find((f) => f.name === c)!.label).join(' ');
export const CORNERS = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'] as const;
export const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;

export const BLACK = '#17181b';
export const WHITE = '#f6f6f3';
export const YELLOW = '#ffd60a';
export const GREEN = '#14a44d';
export const BLUE = '#1667d9';
export const RED = '#d9222f';
export const ORANGE = '#ff7a14';
/** Top, bottom, front, back, right, left. */
export const COLORS = [WHITE, YELLOW, GREEN, BLUE, RED, ORANGE];
export const STICKERS: Look = { plastic: BLACK, border: 0.05, corner: 0.045, round: 0.026, ridge: 0.05 };
export const PLAIN: Look = { plastic: BLACK, border: 0, corner: 0, round: 0.03, ridge: 0.05, inner: 0.02, skin: 'paint', through: true };

export const cubeBody: readonly Face[] = FACES.map(({ n }, i) => ({ s: plane(n, 1), color: i }));
export const CUBE_VIEWS: Spec['views'] = {
  corner: { dir: aim(38, 27), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: aim(45), up: Y },
};
export type Frame = Pick<Spec, 'body' | 'colors' | 'group' | 'views'>;
export const CUBE: Frame = { body: cubeBody, colors: COLORS, group: CUBE_GROUP, views: CUBE_VIEWS };
export const TETRA: Frame = { ...CUBE, group: TETRA_GROUP };
export const cutsOf = (...s: Surf[]): Cut[] => s.map((q) => ({ s: q }));

/** The six halves of a 2x2x2. */
export const HALVES = FACES.map(({ name, label, n }) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2));
/** The eight halves of a Skewb, named by the corner in their middle. */
export const SKEWBS = CORNERS.map((c) => grip(c, `half round the ${word(c)} corner`, 'Skewb halves', at(c), [[plane(at(c), 0), 1]], 120, 1));

/** The layers of a 3x3x3 whose cut under a face is `make` of its axis. */
export function layers(make: (n: Vec3) => Surf, slice = 90, hold?: (n: Vec3) => Surf): Grip[] {
  const outer = FACES.map(({ name, label, n }) => grip(name, `${label} layer`, 'Faces', n, [[make(n), 1]], 90, 2, hold && [[hold(n), 1]]));
  const middle = ([['M', 'left', X], ['E', 'bottom', Y], ['S', 'front', Z]] as const).map(([name, side, n]) => {
    const axis = name === 'S' ? n : neg(n);
    return grip(name, `middle layer, turning like the ${side}`, 'Middle layers', axis, [[make(n), -1], [make(neg(n)), -1]], slice, 1, hold && [[hold(n), -1], [hold(neg(n)), -1]]);
  });
  return [...outer, ...middle];
}

/** The direction halfway between two axes, each taken forwards or backwards. */
export const diagonal = (a: Vec3, i: number, b: Vec3, j: number): Vec3 => normalize([i * a[0] + j * b[0], i * a[1] + j * b[1], i * a[2] + j * b[2]]);

/** Those rotations of a group that take the parts the cuts make to parts again. */
export function keptBy(group: readonly Mat3[], cuts: readonly Cut[], reach = 1.05): readonly Mat3[] {
  const points: Vec3[] = [];
  for (let i = 0; i < 2600; i++) {
    const y = 1 - (2 * i + 1) / 2600;
    const t = Math.PI * (3 - Math.sqrt(5)) * i;
    const r = reach * (0.72 + 0.28 * ((i * 0.618034) % 1));
    points.push([r * Math.cos(t) * Math.sqrt(1 - y * y), r * y, r * Math.sin(t) * Math.sqrt(1 - y * y)]);
  }
  /** The part a point is in, or null near a cut. */
  const part = (p: Vec3): string | null => {
    const g = cuts.map((c) => gap(c.s, p));
    const there = cuts.map((c) => (c.within ?? []).every(([j, side]) => g[j] * side > 0) && (!c.where || c.where(p)));
    return g.some((x, i) => there[i] && Math.abs(x) < 6e-3) ? null : g.map((x, i) => (there[i] ? (x > 0 ? '+' : '-') : '0')).join('');
  };
  const here = points.map(part);
  return group.filter((m) => {
    const [forth, back] = [new Map<string, string>(), new Map<string, string>()];
    return points.every((p, i) => {
      const [a, b] = [here[i], part(mat3Vec(m, p))];
      if (a === null || b === null) return true;
      if (!forth.has(a)) forth.set(a, b);
      if (!back.has(b)) back.set(b, a);
      return forth.get(a) === b && back.get(b) === a;
    });
  });
}
