/**
 * The directions every puzzle here is built on: the 12 five-fold, 20 three-fold and 30 two-fold axes of the
 * icosahedron, their names, and its 60 rotations.
 *
 * Frame: x to the right, y up, z to the front, with a corner of the icosahedron on top. The 12 corners have the
 * Megaminx's face names (U on top, F in front, R to its right, ...), because a corner of an icosahedron and a
 * face of a dodecahedron point the same way.
 */

import { FACES as CORNERS } from '../megaminx/geometry';
import { type Mat3, type Vec3, add, axisAngleMat3, dot, mat3Mul, mat3Vec, normalize } from '../puzzle/vec';

export interface Axis {
  readonly name: string;
  readonly a: Vec3;
}

/** The 12 five-fold axes: the icosahedron's corners. */
export const V: readonly Axis[] = CORNERS.map((c) => ({ name: c.name, a: normalize(c.n) }));

/** Two corners share an edge. */
export const joined = (a: Vec3, b: Vec3): boolean => Math.abs(dot(a, b) - 1 / Math.sqrt(5)) < 1e-6;

const RING_NAMES: ReadonlyArray<readonly string[]> = [
  ['UF', 'UR', 'UBR', 'UBL', 'UL'],
  ['F', 'R', 'BR', 'BL', 'L'],
  ['FR', 'RB', 'B', 'LB', 'FL'],
  ['DF', 'DR', 'DBR', 'DBL', 'DL'],
];

/** The name of a face from where it is: a ring of five round the top, two rings round the middle, five below. */
function faceName(n: Vec3): string {
  const ring = n[1] > 0.6 ? 0 : n[1] > 0 ? 1 : n[1] > -0.6 ? 2 : 3;
  const azimuth = (Math.atan2(n[0], n[2]) * 180) / Math.PI;
  const first = RING_START[ring];
  return RING_NAMES[ring][(((Math.round((azimuth - first) / 72) % 5) + 5) % 5)];
}

const triples = V.flatMap((a, i) =>
  V.flatMap((b, j) => (j > i && joined(a.a, b.a) ? V.flatMap((c, k) => (k > j && joined(a.a, c.a) && joined(b.a, c.a) ? [normalize(add(a.a, add(b.a, c.a)))] : [])) : [])),
);
/** The azimuth of the first face of each ring, the nearest one to the front (on its right if two are as near). */
const RING_START = [0, 1, 2, 3].map((ring) => {
  const at = triples
    .filter((n) => (n[1] > 0.6 ? 0 : n[1] > 0 ? 1 : n[1] > -0.6 ? 2 : 3) === ring)
    .map((n) => (Math.atan2(n[0], n[2]) * 180) / Math.PI)
    .sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
  return Math.abs(Math.abs(at[0]) - Math.abs(at[1])) < 1e-6 ? Math.max(at[0], at[1]) : at[0];
});

/** Rounded: axes of the same height keep their order, whatever a browser's last digits are. */
const byPlace = (a: Axis, b: Axis) => Math.round((b.a[1] - a.a[1]) * 1e6) || 0;

/** The 20 three-fold axes: the icosahedron's faces, top ring first. */
export const F: readonly Axis[] = RING_NAMES.flatMap((names) => names).map((_, i) => {
  const ring = Math.floor(i / 5);
  const n = triples.find((t) => {
    const r = t[1] > 0.6 ? 0 : t[1] > 0 ? 1 : t[1] > -0.6 ? 2 : 3;
    return r === ring && faceName(t) === RING_NAMES[ring][i % 5];
  })!;
  return { name: RING_NAMES[ring][i % 5], a: n };
});

/** The order of the edges at each height, which gives the thirty edge faces and squares their colours (as in the puzzles' icons). */
const EDGE_ORDER = [2, 3, 4, 0, 1, 6, 7, 8, 5, 9, 14, 15, 16, 17, 18, 10, 12, 13, 19, 11, 20, 22, 23, 21, 24, 25, 26, 27, 28, 29];
/** The 30 two-fold axes: the icosahedron's edges, each named by its two corners. */
const EDGES: readonly Axis[] = V.flatMap((a, i) =>
  V.flatMap((b, j) => (j > i && joined(a.a, b.a) ? [{ name: a.name + b.name, a: normalize(add(a.a, b.a)) }] : [])),
).sort(byPlace);
export const E: readonly Axis[] = EDGE_ORDER.map((i) => EDGES[i]);

/** The 60 discs of the Clover Icosahedron, two on every edge, each named by its edge with the corner it is near first. */
export const discs = (tilt: number): readonly Axis[] =>
  V.flatMap((v) =>
    V.flatMap((w) => {
      if (!joined(v.a, w.a)) return [];
      const c = dot(v.a, w.a);
      const across = normalize([w.a[0] - c * v.a[0], w.a[1] - c * v.a[1], w.a[2] - c * v.a[2]]);
      const at = (k: number) => Math.cos(tilt) * v.a[k] + Math.sin(tilt) * across[k];
      return [{ name: v.name + w.name, a: [at(0), at(1), at(2)] as Vec3 }];
    }),
  );

/** The 60 rotations of the icosahedron; the identity is first. */
export const GROUP: readonly Mat3[] = (() => {
  const gens = [axisAngleMat3(V[0].a, (2 * Math.PI) / 5), axisAngleMat3(F[0].a, (2 * Math.PI) / 3)];
  const out: Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  for (let i = 0; i < out.length; i++) {
    for (const g of gens) {
      const m = mat3Mul(g, out[i]);
      if (!out.some((n) => n.every((x, k) => Math.abs(x - m[k]) < 1e-6))) out.push(exact(m));
    }
  }
  return out;
})();

/** The rotation that takes V[0], V[1] exactly where m nearly does: products of many turns would drift. */
function exact(m: Mat3): Mat3 {
  const at = (v: Vec3) => V.reduce((a, b) => (dot(b.a, v) > dot(a.a, v) ? b : a)).a;
  const [p, q] = [V[0].a, V[1].a];
  const [p1, q1] = [at(mat3Vec(m, p)), at(mat3Vec(m, q))];
  const frame = (a: Vec3, b: Vec3): Mat3 => {
    const c = dot(a, b);
    const u = normalize([b[0] - c * a[0], b[1] - c * a[1], b[2] - c * a[2]]);
    const w: Vec3 = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
    return [a[0], u[0], w[0], a[1], u[1], w[1], a[2], u[2], w[2]];
  };
  const [a, b] = [frame(p, q), frame(p1, q1)];
  return mat3Mul(b, [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]]);
}
