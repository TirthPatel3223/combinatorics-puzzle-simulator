/**
 * The tetrahedron, the 12 rotations that map it to itself, and the moves.
 *
 * Frame: y up, z to the front, x to the right, held the way WCA scrambles are applied: one face on the
 * bottom (D), one towards the viewer (F), vertex U on top, L front left, R front right, B at the back.
 *
 * Every vertex has four layers, numbered from the vertex: 1 the tip, 2, 3, and 4 the slab on the
 * opposite face. A move turns layers `from`..`to` about the vertex's axis by a third of a revolution,
 * clockwise (k = 1) or counter-clockwise (k = -1) as seen from that vertex. The face slab (4) is never
 * turned by itself: turning it is the same as turning the other three layers the other way.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec, scale } from '../puzzle/vec';
import { type Plane, halfSpace } from '../puzzle/planes';
import { CUT_DEPTHS } from './config';

const S2 = Math.SQRT2;
const S6 = Math.sqrt(6);

export interface Vertex {
  readonly name: string;
  /** Unit direction from the centre. */
  readonly dir: Vec3;
}

export const VERTICES: readonly Vertex[] = [
  { name: 'U', dir: [0, 1, 0] },
  { name: 'L', dir: [-S6 / 3, -1 / 3, S2 / 3] },
  { name: 'R', dir: [S6 / 3, -1 / 3, S2 / 3] },
  { name: 'B', dir: [0, -1 / 3, (-2 * S2) / 3] },
];
export const VERTEX_NAMES: readonly string[] = VERTICES.map((v) => v.name);
/** The four corners of the solid. */
export const CORNERS: readonly Vec3[] = VERTICES.map((v) => scale(v.dir, 3));

export interface Face {
  /** D, R, L or F: the face opposite vertex U, L, R or B. */
  readonly name: string;
  readonly n: Vec3;
}

export const FACES: readonly Face[] = ['D', 'R', 'L', 'F'].map((name, i) => ({
  name,
  n: VERTICES[i].dir.map((v) => (v === 0 ? 0 : -v)) as unknown as Vec3,
}));

/** The solid: n·x ≤ 1 for every face. */
export const SOLID_HALFSPACES: readonly Plane[] = FACES.map((f) => halfSpace(f.n, 1));

/** The plane n·x = d perpendicular to a vertex's axis, at `depth` of the altitude (4) below the vertex. */
export const cutAt = (depth: number): number => 3 - 4 * depth;
/** The three cuts of a vertex, from the tip down. */
export const CUTS: readonly number[] = CUT_DEPTHS.map(cutAt);
export const TIP_CUT = CUTS[0];

/** Layers per axis; the last one is the slab on the opposite face. */
export const LAYERS = 4;

/** The layer (1 tip .. 4 face slab) of vertex v that a point lies in. */
export function layerOf(p: Vec3, v: number): number {
  const h = dot(VERTICES[v].dir, p);
  let layer = 1;
  while (layer < LAYERS && h <= CUTS[layer - 1]) layer++;
  return layer;
}

/** The vertex a point of the surface is nearest to (by height along its axis), for picking. */
export function vertexOfPoint(p: Vec3): number {
  let best = 0;
  for (let v = 1; v < 4; v++) if (dot(VERTICES[v].dir, p) > dot(VERTICES[best].dir, p)) best = v;
  return best;
}

/** The face whose direction a normal points in. */
export function faceOfNormal(n: Vec3): number {
  let best = 0;
  for (let f = 1; f < 4; f++) if (dot(FACES[f].n, n) > dot(FACES[best].n, n)) best = f;
  return best;
}

// ---------------------------------------------------------------- the rotation group of the solid

const key = (m: Mat3): string => m.map((v) => Math.round(v * 1e5) + 0).join(',');
const clean = (m: Mat3): Mat3 => m.map((v) => (Math.abs(v) < 1e-12 ? 0 : v)) as unknown as Mat3;

/** The 12 rotations that map the tetrahedron to itself, identity first. */
export const GROUP: readonly Mat3[] = (() => {
  const gens = [axisAngleMat3(VERTICES[0].dir, (2 * Math.PI) / 3), axisAngleMat3(VERTICES[1].dir, (2 * Math.PI) / 3)];
  const out: Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  const seen = new Set([key(out[0])]);
  for (let i = 0; i < out.length; i++) {
    for (const g of gens) {
      const m = clean(mat3Mul(g, out[i]));
      if (!seen.has(key(m))) {
        seen.add(key(m));
        out.push(m);
      }
    }
  }
  return out;
})();
export const GROUP_SIZE = GROUP.length;

const INDEX = new Map(GROUP.map((m, i) => [key(m), i]));
/** Index in GROUP of a rotation matrix that is in the group. */
export function groupIndex(m: Mat3): number {
  const i = INDEX.get(key(clean(m)));
  if (i === undefined) throw new Error('not a rotation of the tetrahedron');
  return i;
}

/** MUL[a * 12 + b] is the index of GROUP[a] · GROUP[b] (b first). */
export const MUL: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * GROUP_SIZE);
  for (let a = 0; a < GROUP_SIZE; a++) {
    for (let b = 0; b < GROUP_SIZE; b++) t[a * GROUP_SIZE + b] = groupIndex(mat3Mul(GROUP[a], GROUP[b]));
  }
  return t;
})();

// ---------------------------------------------------------------- moves

export interface Part {
  /** Vertex index: 0 U, 1 L, 2 R, 3 B. */
  readonly v: number;
  /** First and last layer turned, counted from the vertex (1 is the tip), 1 <= from <= to <= 3. */
  readonly from: number;
  readonly to: number;
}

export interface Move extends Part {
  /** 1 clockwise seen from the vertex, -1 counter-clockwise. */
  readonly k: 1 | -1;
}

export const invertMove = (m: Move): Move => ({ ...m, k: m.k === 1 ? -1 : 1 });

/** Right-handed angle about the vertex's outward axis that the carried pieces turn by. */
export const moveAngle = (m: Move): number => (-m.k * 2 * Math.PI) / 3;

/** TURN[v][k > 0 ? 1 : 0]: the group element that turns about vertex v. */
const TURN: readonly (readonly number[])[] = VERTICES.map((vertex) =>
  [-1, 1].map((k) => groupIndex(axisAngleMat3(vertex.dir, (-k * 2 * Math.PI) / 3))),
);

/** Group element applied to the pieces a move carries. */
export const moveElement = (m: Move): number => TURN[m.v][m.k > 0 ? 1 : 0];

/** Does the move carry a piece whose representative point is p? */
export function carries(p: Vec3, m: Part): boolean {
  const layer = layerOf(p, m.v);
  return layer >= m.from && layer <= m.to;
}

export const turnPoint = (p: Vec3, m: Move): Vec3 => mat3Vec(GROUP[moveElement(m)], p);
