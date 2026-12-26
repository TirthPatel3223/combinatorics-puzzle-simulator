/**
 * The dodecahedron, its twelve faces and the 60 rotations that map it to itself, the cuts and the moves.
 *
 * Frame: x to the right, y up (U), z to the front (F). The five faces around U sit at azimuth 0°, 72°,
 * ... measured from +z towards +x, so F is in front and R to its right. The five around D sit between
 * them, at 36°, 108°, ... Turning a face by one fifth is 72°, clockwise seen from outside that face.
 *
 * Every face has four cuts about its axis: three flat ones (config.ts PLANES) and a cone from the centre that
 * goes deepest (CUT_ANGLE). Between them they hold the face's four layers, numbered from the outside: 0
 * beyond the first plane, 1 and 2 between two planes, 3 inside the cone but short of the last plane. A move
 * turns one layer by k fifths:
 *
 *   R                 {R, layer 0}     the face's outer layer
 *   2R, 3R, 4R        {R, layer 1-3}   its second, third or fourth layer alone (a slice)
 *
 * An edge shows eight stickers: four layers from the face at each of its ends. What the four layers of a
 * face and the four of the one opposite leave between them is a wide band round the middle, with the caps of
 * the ten other faces. Turning it is the same as turning all eight layers the other way, so it has no move
 * of its own. There are no wide turns, whole-puzzle turns (y) or Pochmann moves (R++) either.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, normalize } from '../puzzle/vec';
import { type Plane, halfSpace } from '../puzzle/planes';
import { CUT_ANGLE, PLANES } from './config';

export interface Face {
  readonly name: string;
  /** Unit outward normal. */
  readonly n: Vec3;
}

const ELEVATION = Math.atan(0.5);
const ring = (azimuthDeg: number, sign: 1 | -1): Vec3 => {
  const a = (azimuthDeg * Math.PI) / 180;
  return [Math.cos(ELEVATION) * Math.sin(a), sign * Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.cos(a)];
};

export const FACES: readonly Face[] = [
  { name: 'U', n: [0, 1, 0] },
  { name: 'F', n: ring(0, 1) },
  { name: 'R', n: ring(72, 1) },
  { name: 'BR', n: ring(144, 1) },
  { name: 'BL', n: ring(216, 1) },
  { name: 'L', n: ring(288, 1) },
  { name: 'D', n: [0, -1, 0] },
  { name: 'DR', n: ring(36, -1) },
  { name: 'DBR', n: ring(108, -1) },
  { name: 'B', n: ring(180, -1) },
  { name: 'DBL', n: ring(252, -1) },
  { name: 'DL', n: ring(324, -1) },
];
export const FACE_COUNT = FACES.length;
export const FACE_NAMES: readonly string[] = FACES.map((f) => f.name);
export const faceIndex = (name: string): number => FACE_NAMES.indexOf(name);

/** Faces u and v share an edge (their normals make the dodecahedron's dihedral angle). */
export const adjacent = (u: number, v: number): boolean => u !== v && dot(FACES[u].n, FACES[v].n) > 0.4;
/** The face opposite to f. */
export const opposite = (f: number): number => FACES.findIndex((g) => dot(g.n, FACES[f].n) < -0.99);

/** The face plane n·x ≤ 1 for every face: the dodecahedron itself. */
export const SOLID_HALFSPACES: readonly Plane[] = FACES.map((f) => halfSpace(f.n, 1));

/** The face whose plane a point is nearest to (by direction), for picking. */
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

// ---------------------------------------------------------------- the rotation group of the solid

const key = (m: Mat3): string => m.map((v) => Math.round(v * 1e5) + 0).join(',');
const clean = (m: Mat3): Mat3 => m.map((v) => (Math.abs(v) < 1e-12 ? 0 : v)) as unknown as Mat3;

/** The 60 rotations that map the dodecahedron to itself, identity first. */
export const GROUP: readonly Mat3[] = (() => {
  const gens = [axisAngleMat3(FACES[0].n, (2 * Math.PI) / 5), axisAngleMat3(FACES[1].n, (2 * Math.PI) / 5)];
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
  if (i === undefined) throw new Error('not a rotation of the dodecahedron');
  return i;
}

/** MUL[a * 60 + b] is the index of GROUP[a] · GROUP[b] (b first). */
export const MUL: Int16Array = (() => {
  const t = new Int16Array(GROUP_SIZE * GROUP_SIZE);
  for (let a = 0; a < GROUP_SIZE; a++) {
    for (let b = 0; b < GROUP_SIZE; b++) t[a * GROUP_SIZE + b] = groupIndex(mat3Mul(GROUP[a], GROUP[b]));
  }
  return t;
})();

/** Index of the group element that undoes g. */
export const INVERSE: Int16Array = (() => {
  const t = new Int16Array(GROUP_SIZE);
  for (let a = 0; a < GROUP_SIZE; a++) {
    for (let b = 0; b < GROUP_SIZE; b++) if (MUL[a * GROUP_SIZE + b] === 0) t[a] = b;
  }
  return t;
})();

// ---------------------------------------------------------------- moves

export interface Move {
  readonly face: number;
  /** Clockwise fifths seen from outside the face: -2, -1, 1 or 2. */
  readonly k: number;
  /** Counted from the face: 0 its outer layer, 1 to 3 its second to fourth layer alone. */
  readonly layer: number;
}

export const invertMove = (m: Move): Move => ({ ...m, k: -m.k });

/** Right-handed angle about the face's outward normal that the carried pieces turn by. */
export const moveAngle = (m: Move): number => (-m.k * 2 * Math.PI) / 5;

/** TURN[f][k + 2]: the group element that turns by k clockwise fifths about face f (k = 0 is identity). */
const TURN: readonly (readonly number[])[] = FACES.map((f) =>
  [-2, -1, 0, 1, 2].map((k) => groupIndex(axisAngleMat3(f.n, (-k * 2 * Math.PI) / 5))),
);

/** Group element applied to the pieces a move carries. */
export const moveElement = (m: Move): number => TURN[m.face][m.k + 2];

/** The matrix of that element. */
export const moveRotation = (m: Move): Mat3 => GROUP[moveElement(m)];

const COS_CUT = Math.cos(CUT_ANGLE);

/** The layer of face f that a point of the puzzle (seen from the centre, inside the solid) lies in, or -1. */
export function layerOf(p: Vec3, f: number): number {
  const height = dot(FACES[f].n, p);
  const i = PLANES.findIndex((d) => height > d);
  if (i >= 0) return i;
  return dot(FACES[f].n, normalize(p)) > COS_CUT ? PLANES.length : -1;
}
