/**
 * The regular octahedron, the 24 rotations that map it to itself, and the 4-layer moves.
 *
 * Frame (standard Corner-In-Front FTO grip): x right, y up, z towards the viewer.
 * A vertex sits at +z (0, 0, √3), with the four front faces forming a diamond around it:
 * U (top), R (right), F (bottom), L (left); and the four back faces behind:
 * B (top-back, opp F), D (bottom-back, opp U), BR (right-back, opp L), BL (left-back, opp R).
 *
 * Along any face axis f, the cut planes at +CUT_DEPTH, 0, -CUT_DEPTH divide the solid into four layers:
 *   1: outer face layer   (n_f·x > CUT_DEPTH)
 *   2: inner face slice   (0 <= n_f·x <= CUT_DEPTH)
 *   3: opposite inner     (-CUT_DEPTH <= n_f·x < 0)
 *   4: opposite outer     (n_f·x < -CUT_DEPTH)
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { CUT_DEPTH } from './config';

const S3 = Math.sqrt(3);
const S32 = Math.sqrt(1.5);
const N2 = Math.SQRT2 / S3;
const N1 = 1 / S3;

/** The six vertices of the octahedron (distance √3 from the centre). */
export const CORNERS: readonly Vec3[] = [
  [0, 0, S3],       // 0: front
  [0, 0, -S3],      // 1: back
  [S32, S32, 0],    // 2: top-right
  [-S32, S32, 0],   // 3: top-left
  [S32, -S32, 0],   // 4: bottom-right
  [-S32, -S32, 0],  // 5: bottom-left
];

export interface Face {
  readonly name: string;
  /** Unit outward normal. */
  readonly n: Vec3;
  /** Tetrahedral orbit: 0 for {U, F, BR, BL}, 1 for {D, B, R, L}. */
  readonly orbit: 0 | 1;
}

export const FACES: readonly Face[] = [
  { name: 'U', n: [0, N2, N1], orbit: 0 },
  { name: 'F', n: [0, -N2, N1], orbit: 0 },
  { name: 'R', n: [N2, 0, N1], orbit: 1 },
  { name: 'L', n: [-N2, 0, N1], orbit: 1 },
  { name: 'B', n: [0, N2, -N1], orbit: 1 },
  { name: 'D', n: [0, -N2, -N1], orbit: 1 },
  { name: 'BR', n: [N2, 0, -N1], orbit: 0 },
  { name: 'BL', n: [-N2, 0, -N1], orbit: 0 },
];

export const FACE_COUNT = FACES.length;
export const FACE_NAMES: readonly string[] = FACES.map((f) => f.name);
export const faceIndex = (name: string): number => FACE_NAMES.indexOf(name);

/** Faces u and v share an edge (normals have dot product +1/3). */
export const adjacent = (u: number, v: number): boolean => u !== v && dot(FACES[u].n, FACES[v].n) > 0.2;
/** The face opposite to f. */
export const opposite = (f: number): number => FACES.findIndex((g) => dot(g.n, FACES[f].n) < -0.99);
/** Canonical axis index (0..3) shared by a face and its opposite. */
export const axisOf = (f: number): number => Math.min(f, opposite(f));

/** The solid: n·x ≤ 1 for every face. */
export const SOLID_HALFSPACES: readonly Plane[] = FACES.map((f) => halfSpace(f.n, 1));

/** Layers along any face axis: 1 outer, 2 inner slice, 3 opp inner slice, 4 opp outer. */
export const LAYERS = 4;

/** The layer (1..4) along face `f`'s axis that a point lies in. */
export function layerOf(p: Vec3, f: number): number {
  const h = dot(FACES[f].n, p);
  if (h > CUT_DEPTH) return 1;
  if (h >= 0) return 2;
  if (h >= -CUT_DEPTH) return 3;
  return 4;
}

/** The face whose plane a point is nearest to, for picking. */
export function faceOfPoint(p: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < FACE_COUNT; i++) {
    const d = dot(FACES[i].n, p);
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  }
  return best;
}

/** The face whose outward normal matches n. */
export const faceOfNormal = (n: Vec3): number => faceOfPoint(n);

// ---------------------------------------------------------------- the rotation group of the solid

const key = (m: Mat3): string => m.map((v) => Math.round(v * 1e5) + 0).join(',');
const clean = (m: Mat3): Mat3 => m.map((v) => (Math.abs(v) < 1e-12 ? 0 : v)) as unknown as Mat3;

/** The 24 rotations that map the octahedron to itself, identity first. */
export const GROUP: readonly Mat3[] = (() => {
  const gens = [axisAngleMat3(FACES[0].n, (2 * Math.PI) / 3), axisAngleMat3(FACES[2].n, (2 * Math.PI) / 3)];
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
/** Index in GROUP of a rotation matrix that is in the group. */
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
  /** Face index: 0..7 (U, F, R, L, B, D, BR, BL). */
  readonly face: number;
  /** First and last layer turned from that face (1 = outer face, 2 = inner slice). */
  readonly from: number;
  readonly to: number;
}

export interface Move extends Part {
  /** 1 clockwise seen from outside that face (120°), -1 counter-clockwise. */
  readonly k: 1 | -1;
}

export const invertMove = (m: Move): Move => ({ ...m, k: m.k === 1 ? -1 : 1 });

/** Right-handed angle about the face's outward normal that the carried pieces turn by. */
export const moveAngle = (m: Move): number => (-m.k * 2 * Math.PI) / 3;

/** TURN[f][k > 0 ? 1 : 0]: the group element that turns about face f. */
const TURN: readonly (readonly number[])[] = FACES.map((f) =>
  [-1, 1].map((k) => groupIndex(axisAngleMat3(f.n, (-k * 2 * Math.PI) / 3))),
);

/** Group element applied to the pieces a move carries. */
export const moveElement = (m: Move): number => TURN[m.face][m.k > 0 ? 1 : 0];

/** Does the move carry a piece whose representative point is p? */
export function carries(p: Vec3, m: Part): boolean {
  const layer = layerOf(p, m.face);
  return layer >= m.from && layer <= m.to;
}

export const turnPoint = (p: Vec3, m: Move): Vec3 => mat3Vec(GROUP[moveElement(m)], p);
