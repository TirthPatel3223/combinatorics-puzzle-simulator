import { type Mat3, type Vec3, axisAngleMat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../puzzle/vec';
import { type FaceId, FACE_IDS } from './config';

/**
 * Exact geometry, orientation table, and turn definitions for the MFJS MeiLong Skewb Mixup series (I, II, III).
 *
 * Coordinate convention:
 *   x = +R, y = +U, z = +F  (right-handed cube frame [-1, 1]^3).
 */

export const FACE_NORMAL: Readonly<Record<FaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

export type CornerName = 'UFR' | 'UFL' | 'UBR' | 'UBL' | 'DFR' | 'DFL' | 'DBR' | 'DBL';

export type CircleName =
  | 'UF'
  | 'UR'
  | 'UB'
  | 'UL'
  | 'DF'
  | 'DR'
  | 'DB'
  | 'DL'
  | 'FR'
  | 'FL'
  | 'BR'
  | 'BL';

export type TurnName = CornerName | CircleName;

export interface CornerDef {
  readonly id: number;
  readonly name: CornerName;
  readonly diag: number;
  readonly sign: Vec3;
  readonly axis: Vec3;
  readonly faces: readonly [FaceId, FaceId, FaceId];
  readonly tet: 1 | -1;
}

const invSqrt3 = 1 / Math.sqrt(3);

function makeCorner(
  id: number,
  name: CornerName,
  sx: number,
  sy: number,
  sz: number,
  faces: readonly [FaceId, FaceId, FaceId],
): CornerDef {
  const diag = (sy * sx > 0 ? 0 : 2) + (sz * sx > 0 ? 0 : 1);
  return {
    id,
    name,
    diag,
    sign: [sx, sy, sz],
    axis: [sx * invSqrt3, sy * invSqrt3, sz * invSqrt3],
    faces,
    tet: (sx * sy * sz > 0 ? 1 : -1) as 1 | -1,
  };
}

export const CORNERS: readonly CornerDef[] = [
  makeCorner(0, 'UFR', 1, 1, 1, ['U', 'R', 'F']),
  makeCorner(1, 'UFL', -1, 1, 1, ['U', 'F', 'L']),
  makeCorner(2, 'UBR', 1, 1, -1, ['U', 'B', 'R']),
  makeCorner(3, 'UBL', -1, 1, -1, ['U', 'L', 'B']),
  makeCorner(4, 'DFR', 1, -1, 1, ['D', 'F', 'R']),
  makeCorner(5, 'DFL', -1, -1, 1, ['D', 'L', 'F']),
  makeCorner(6, 'DBR', 1, -1, -1, ['D', 'R', 'B']),
  makeCorner(7, 'DBL', -1, -1, -1, ['D', 'B', 'L']),
];

export const CORNER_NAMES: readonly CornerName[] = CORNERS.map((c) => c.name);

export const CIRCLES: readonly CircleName[] = [
  'UF', 'UR', 'UB', 'UL',
  'DF', 'DR', 'DB', 'DL',
  'FR', 'FL', 'BR', 'BL',
] as const;

export const ALL_TURNS: readonly TurnName[] = [...CORNER_NAMES, ...CIRCLES];

export function isSkewbTurn(t: TurnName): t is CornerName {
  return t.length === 3;
}

export function isCircleTurn(t: TurnName): t is CircleName {
  return t.length === 2;
}

export function cornerOfTurn(t: CornerName): CornerDef {
  const idx = CORNERS.findIndex((c) => c.name === t);
  return CORNERS[idx];
}

export function circleOfFaces(a: FaceId, b: FaceId): CircleName | null {
  for (const c of CIRCLES) {
    if ((c[0] === a && c[1] === b) || (c[0] === b && c[1] === a)) return c;
  }
  return null;
}

export function turnOf(token: string): TurnName | null {
  const up = token.toUpperCase();
  if (up.length === 3) {
    const key = [...up].sort().join('');
    const c = CORNERS.find((x) => [...x.name].sort().join('') === key);
    return c ? c.name : null;
  }
  if (up.length === 2) {
    const c = CIRCLES.find((x) => (x[0] === up[0] && x[1] === up[1]) || (x[0] === up[1] && x[1] === up[0]));
    return c ?? null;
  }
  return null;
}

/**
 * Orientation table pre-seeded with the exact 120-element Skewb + 60° group (0..23 = O,
 * 24..119 = R_{60°}(d_k)·O), plus dynamic 1e-9 interning for Mixup II (90°) and Mixup III (60°)
 * sector orientations so long sequences stay drift-free.
 */
export class Mixup1OrientationTable {
  static readonly IDENTITY = 0;
  readonly mats: Mat3[] = [];
  private readonly keys = new Map<string, number>();
  private readonly invTable: number[] = [];
  private readonly mulTable = new Map<string, Map<number, number>>();

  constructor() {
    const keyOf = (m: Mat3) => m.map((v) => Math.round(v * 1e6)).join(',');

    const addMat = (m: Mat3): number => {
      const k = keyOf(m);
      const existing = this.keys.get(k);
      if (existing !== undefined) return existing;
      const id = this.mats.length;
      this.mats.push(m);
      this.keys.set(k, id);
      return id;
    };

    // 1. Identity first (id 0), then all 24 proper cube rotations O
    addMat([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const perms: readonly (readonly [number, number, number])[] = [
      [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
    ];
    for (const p of perms) {
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const m: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
            m[p[0]] = sx;
            m[3 + p[1]] = sy;
            m[6 + p[2]] = sz;
            const det =
              m[0] * (m[4] * m[8] - m[5] * m[7]) -
              m[1] * (m[3] * m[8] - m[5] * m[6]) +
              m[2] * (m[3] * m[7] - m[4] * m[6]);
            if (det === 1) addMat(m as unknown as Mat3);
          }
        }
      }
    }

    // 2. Add R_{60°}(d_k) * O for the 4 body diagonals -> indices 0..119
    const seenDiag = new Set<number>();
    for (const c of CORNERS) {
      if (seenDiag.has(c.diag)) continue;
      seenDiag.add(c.diag);
      const r60 = axisAngleMat3(c.axis, Math.PI / 3);
      for (let i = 0; i < 24; i++) {
        addMat(mat3Mul(r60, this.mats[i]));
      }
    }

    for (let i = 0; i < this.mats.length; i++) {
      this.invTable[i] = this.find(mat3Transpose(this.mats[i]));
    }
  }

  get size(): number {
    return this.mats.length;
  }

  get(id: number): Mat3 {
    return this.mats[id];
  }

  /** Intern an arbitrary exact SO(3) matrix (keyed at 1e-6 with 1e-9 boundary scan). */
  intern(m: Mat3): number {
    const k = m.map((v) => Math.round(v * 1e6)).join(',');
    const hit = this.keys.get(k);
    if (hit !== undefined) return hit;
    for (let i = 0; i < this.mats.length; i++) {
      const e = this.mats[i];
      let same = true;
      for (let j = 0; j < 9 && same; j++) if (Math.abs(e[j] - m[j]) > 1e-9) same = false;
      if (same) {
        this.keys.set(k, i);
        return i;
      }
    }
    const id = this.mats.length;
    this.mats.push(m);
    this.keys.set(k, id);
    return id;
  }

  find(m: Mat3): number {
    const k = m.map((v) => Math.round(v * 1e6)).join(',');
    const id = this.keys.get(k);
    if (id !== undefined) return id;
    for (let i = 0; i < 120; i++) {
      const e = this.mats[i];
      let same = true;
      for (let j = 0; j < 9 && same; j++) if (Math.abs(e[j] - m[j]) > 1e-6) same = false;
      if (same) return i;
    }
    throw new Error(`Orientation matrix outside 120-element base group: [${m.map((v) => v.toFixed(4)).join(', ')}]`);
  }

  inv(id: number): number {
    if (id < this.invTable.length) return this.invTable[id];
    const invId = this.intern(mat3Transpose(this.mats[id]));
    this.invTable[id] = invId;
    return invId;
  }

  /** Left-multiply orientation `id` by rotation `rot` (cached by `genKey`, interning new poses when needed). */
  mulWith(genKey: string, rot: Mat3, id: number): number {
    let tbl = this.mulTable.get(genKey);
    if (!tbl) {
      tbl = new Map<number, number>();
      this.mulTable.set(genKey, tbl);
    }
    const cached = tbl.get(id);
    if (cached !== undefined) return cached;
    const next = this.intern(mat3Mul(rot, this.mats[id]));
    tbl.set(id, next);
    return next;
  }
}

export const ORIENTATION_TABLE = new Mixup1OrientationTable();

/** An orthonormal basis [u, w] perpendicular to unit vector `n` (right-handed: u × w = n). */
export function perpBasis(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  return [u, w];
}

/** Which face (+-1 on x,y,z) has outward normal `n`? */
export function faceFromNormal(n: Vec3): FaceId | null {
  for (const f of FACE_IDS) {
    if (dot(FACE_NORMAL[f], n) > 0.99) return f;
  }
  return null;
}

export { mat3Vec };
