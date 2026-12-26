/**
 * The regular octahedron, its 24 chiral rotations, and the 6-vertex corner-turning moves.
 *
 * Frame (Vertex-In-Front CTO grip): x right, y up, z towards the viewer.
 * The six vertices sit on the coordinate axes at distance √3:
 *   U (0, +√3, 0), D (0, -√3, 0), R (+√3, 0, 0), L (-√3, 0, 0), F (0, 0, +√3), B (0, 0, -√3).
 *
 * Each vertex axis has 5 layers from that vertex (1 tip .. 5 opposite tip):
 *   1: tip          n_v·x > 2√3/3
 *   2: 2nd ring     √3/3 < n_v·x ≤ 2√3/3
 *   3: middle slice -√3/3 ≤ n_v·x ≤ √3/3
 *   4: opp 2nd ring -2√3/3 ≤ n_v·x < -√3/3
 *   5: opp tip      n_v·x < -2√3/3
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, scale } from '../puzzle/vec';
import { CUT_DEPTHS } from './config';

const S3 = Math.sqrt(3);
const N = 1 / S3;

export interface Vertex {
  readonly name: string;
  /** Unit outward direction from the centre. */
  readonly dir: Vec3;
}

export const VERTICES: readonly Vertex[] = [
  { name: 'U', dir: [0, 1, 0] },
  { name: 'R', dir: [1, 0, 0] },
  { name: 'F', dir: [0, 0, 1] },
  { name: 'L', dir: [-1, 0, 0] },
  { name: 'B', dir: [0, 0, -1] },
  { name: 'D', dir: [0, -1, 0] },
];
export const VERTEX_COUNT = VERTICES.length;
export const VERTEX_NAMES: readonly string[] = VERTICES.map((v) => v.name);
export const vertexIndex = (name: string): number => VERTEX_NAMES.indexOf(name);

/** The six corners of the octahedron (distance √3 from the centre). */
export const CORNERS: readonly Vec3[] = VERTICES.map((v) => scale(v.dir, S3));

export interface Face {
  readonly name: string;
  /** Unit outward normal: (±1, ±1, ±1)/√3. */
  readonly n: Vec3;
  /** Vertex indices in counter-clockwise order seen from outside. */
  readonly verts: readonly [number, number, number];
}

// Vertex indices: 0=U, 1=R, 2=F, 3=L, 4=B, 5=D
export const FACES: readonly Face[] = [
  { name: 'UFR', n: [N, N, N], verts: [0, 2, 1] },
  { name: 'DFR', n: [N, -N, N], verts: [2, 5, 1] },
  { name: 'DFL', n: [-N, -N, N], verts: [2, 3, 5] },
  { name: 'UFL', n: [-N, N, N], verts: [0, 3, 2] },
  { name: 'UBR', n: [N, N, -N], verts: [0, 1, 4] },
  { name: 'DBR', n: [N, -N, -N], verts: [1, 5, 4] },
  { name: 'DBL', n: [-N, -N, -N], verts: [5, 3, 4] },
  { name: 'UBL', n: [-N, N, -N], verts: [0, 4, 3] },
];
export const FACE_COUNT = FACES.length;
export const FACE_NAMES: readonly string[] = FACES.map((f) => f.name);

export const adjacent = (u: number, v: number): boolean => u !== v && dot(FACES[u].n, FACES[v].n) > 0.2;
export const oppositeVertex = (v: number): number => VERTICES.findIndex((g) => dot(g.dir, VERTICES[v].dir) < -0.99);

/** The solid: n·x ≤ 1 for every face. */
export const SOLID_HALFSPACES: readonly Plane[] = FACES.map((f) => halfSpace(f.n, 1));

/** Cut plane offsets along each vertex unit direction: ±(1/3)√3 and ±(2/3)√3. */
export const CUT_INNER = CUT_DEPTHS[0] * S3;
export const CUT_OUTER = CUT_DEPTHS[1] * S3;
export const CUTS: readonly number[] = [CUT_OUTER, CUT_INNER, -CUT_INNER, -CUT_OUTER];

/** 5 layers along each vertex axis (1 tip .. 5 opposite tip). */
export const LAYERS = 5;

/** The layer (1..5) along vertex `v`'s axis that a point lies in. */
export function layerOf(p: Vec3, v: number): number {
  const h = dot(VERTICES[v].dir, p);
  if (h > CUT_OUTER) return 1;
  if (h > CUT_INNER) return 2;
  if (h >= -CUT_INNER) return 3;
  if (h >= -CUT_OUTER) return 4;
  return 5;
}

/** The vertex a surface point is nearest to (by projection along its axis), for picking. */
export function vertexOfPoint(p: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < VERTEX_COUNT; i++) {
    const d = dot(VERTICES[i].dir, p);
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  }
  return best;
}

export function faceOfNormal(n: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < FACE_COUNT; i++) {
    const d = dot(FACES[i].n, n);
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  }
  return best;
}

// ---------------------------------------------------------------- the rotation group of the solid

const key = (m: Mat3): string => m.map((v) => Math.round(v * 1e5) + 0).join(',');
const clean = (m: Mat3): Mat3 => m.map((v) => (Math.abs(v) < 1e-12 ? 0 : v)) as unknown as Mat3;

/** The 24 rotations that map the octahedron to itself, identity first. */
export const GROUP: readonly Mat3[] = (() => {
  const gens = [axisAngleMat3(VERTICES[0].dir, Math.PI / 2), axisAngleMat3(VERTICES[1].dir, Math.PI / 2)];
  const out: Mat3[] = [clean([1, 0, 0, 0, 1, 0, 0, 0, 1])];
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
export function groupIndex(m: Mat3): number {
  const i = INDEX.get(key(clean(m)));
  if (i === undefined) throw new Error('not a rotation of the octahedron');
  return i;
}

/** MUL[a * 24 + b] is the index of GROUP[a] · GROUP[b] (b first). */
export const MUL: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * GROUP_SIZE);
  for (let a = 0; a < GROUP_SIZE; a++) {
    for (let b = 0; b < GROUP_SIZE; b++) t[a * GROUP_SIZE + b] = groupIndex(mat3Mul(GROUP[a], GROUP[b]));
  }
  return t;
})();

// ---------------------------------------------------------------- moves

export interface Part {
  /** Vertex index: 0..5 (U, R, F, L, B, D). */
  readonly v: number;
  /** First and last layer turned from that vertex (1 = tip, 2 = 2nd ring, 3 = middle slice). */
  readonly from: number;
  readonly to: number;
}

export type Quarter = -1 | 1 | 2;

export interface Move extends Part {
  /** Quarter turns clockwise seen from outside that vertex: 1 = 90° CW, -1 = 90° CCW, 2 = 180°. */
  readonly k: Quarter;
}

export const invertMove = (m: Move): Move => ({ ...m, k: m.k === 2 ? 2 : m.k === 1 ? -1 : 1 });

/** Right-handed angle about the vertex's outward normal that the carried pieces turn by. */
export const moveAngle = (m: Pick<Move, 'k'>): number => (-m.k * Math.PI) / 2;

/** Index in GROUP of a move's rotation. */
export const moveElement = (m: Pick<Move, 'v' | 'k'>): number =>
  groupIndex(axisAngleMat3(VERTICES[m.v].dir, moveAngle(m)));

/** Whether a piece represented by point `p` is carried by `part`. */
export function carries(p: Vec3, part: Part): boolean {
  const l = layerOf(p, part.v);
  return l >= part.from && l <= part.to;
}
