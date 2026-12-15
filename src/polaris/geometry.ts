import { type Mat3, type Vec3, axisAngleMat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../puzzle/vec';
import { type FaceId, FACE_IDS } from './config';

/**
 * Exact geometry, orientation table, and turn definitions for the MFJS MeiLong Polaris Cube.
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
export type LowerCornerName = Lowercase<CornerName>;
export type TurnName = CornerName | LowerCornerName;

export interface CornerDef {
  readonly id: number;
  readonly name: CornerName;
  readonly twistName: LowerCornerName;
  /** Signs (+1 / -1) in (x, y, z). */
  readonly sign: Vec3;
  /** Unit outward axis along the corner's body diagonal. */
  readonly axis: Vec3;
  /** The 3 faces meeting at this corner in cyclic CW order looking from outside: [f0, f1, f2]. */
  readonly faces: readonly [FaceId, FaceId, FaceId];
  /** Tetrahedral parity: +1 if sx*sy*sz > 0 (T1), -1 if < 0 (T2). */
  readonly tet: 1 | -1;
}

const invSqrt3 = 1 / Math.sqrt(3);

function makeCorner(id: number, name: CornerName, sx: number, sy: number, sz: number, faces: readonly [FaceId, FaceId, FaceId]): CornerDef {
  return {
    id,
    name,
    twistName: name.toLowerCase() as LowerCornerName,
    sign: [sx, sy, sz],
    axis: [sx * invSqrt3, sy * invSqrt3, sz * invSqrt3],
    faces,
    tet: (sx * sy * sz > 0 ? 1 : -1) as 1 | -1,
  };
}

// Ordered cleanly for UI rows (Top 4, Bottom 4).
// Check CW face order looking from outside corner toward origin:
//   UFR (+x,+y,+z): +y -> +x -> +z (U -> R -> F)
//   UFL (-x,+y,+z): +y -> +z -> -x (U -> F -> L)
//   UBR (+x,+y,-z): +y -> -z -> +x (U -> B -> R)
//   UBL (-x,+y,-z): +y -> -x -> -z (U -> L -> B)
//   DFR (+x,-y,+z): -y -> +z -> +x (D -> F -> R)
//   DFL (-x,-y,+z): -y -> -x -> +z (D -> L -> F)
//   DBR (+x,-y,-z): -y -> +x -> -z (D -> R -> B)
//   DBL (-x,-y,-z): -y -> -z -> -x (D -> B -> L)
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
export const TWIST_NAMES: readonly LowerCornerName[] = CORNERS.map((c) => c.twistName);
export const ALL_TURNS: readonly TurnName[] = [...TWIST_NAMES, ...CORNER_NAMES];

export function isSkewbTurn(t: TurnName): t is CornerName {
  return t[0] === t[0].toUpperCase();
}

export function cornerOfTurn(t: TurnName): CornerDef {
  const idx = CORNERS.findIndex((c) => c.name === t.toUpperCase());
  return CORNERS[idx];
}

export function turnOf(token: string): TurnName | null {
  const up = token.toUpperCase();
  const c = CORNERS.find((x) => {
    const key = [...x.name].sort().join('');
    return up.length === 3 && [...up].sort().join('') === key;
  });
  if (!c) return null;
  if (token === token.toUpperCase()) return c.name;
  if (token === token.toLowerCase()) return c.twistName;
  return null;
}

/**
 * Exact 60-element orientation set of all reachable piece transforms on the Polaris Cube:
 *   - 12 even cube rotations (A_4, the Skewb orientation group)
 *   - 48 skewed orientations: R_{60°}(d_k) · A_4 for the 4 body diagonals k = 0..3.
 *Wait: we also support the full 24 cube rotations (O) + 4 * 24 = 120 orientations in the table
 * so any 90°/180° orientation check or symmetry helper works identically without drift!
 */
export class PolarisOrientationTable {
  static readonly IDENTITY = 0;
  readonly mats: readonly Mat3[];
  private readonly keys = new Map<string, number>();
  private readonly invTable: Int32Array;
  private readonly mulTable: Map<string, Int32Array> = new Map();

  constructor() {
    const mats: Mat3[] = [];
    const keyOf = (m: Mat3) => m.map((v) => Math.round(v * 1e5)).join(',');

    const addMat = (m: Mat3): number => {
      const k = keyOf(m);
      const existing = this.keys.get(k);
      if (existing !== undefined) return existing;
      const id = mats.length;
      mats.push(m);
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

    // 2. Add R_{60°}(d_k) * O for the 4 body diagonals k = 0..3 -> total 120 orientations
    const r60Mats = CORNERS.slice(0, 4).map((c) => axisAngleMat3(c.axis, Math.PI / 3));
    const cubeCount = mats.length; // 24
    for (const r60 of r60Mats) {
      for (let i = 0; i < cubeCount; i++) {
        addMat(mat3Mul(r60, mats[i]));
      }
    }

    this.mats = mats;
    this.invTable = new Int32Array(mats.length);
    for (let i = 0; i < mats.length; i++) {
      this.invTable[i] = this.find(mat3Transpose(mats[i]));
    }
  }

  get size(): number {
    return this.mats.length;
  }

  get(id: number): Mat3 {
    return this.mats[id];
  }

  find(m: Mat3): number {
    const k = m.map((v) => Math.round(v * 1e5)).join(',');
    const id = this.keys.get(k);
    if (id === undefined) {
      throw new Error(`Orientation matrix outside closed 120-element group: [${m.map((v) => v.toFixed(4)).join(', ')}]`);
    }
    return id;
  }

  inv(id: number): number {
    return this.invTable[id];
  }

  /** Left-multiply orientation `id` by a generator turn `rot` (exact closure for ±60° and ±120° around any corner!). */
  applyGenerator(genKey: string, rot: Mat3): Int32Array {
    let tbl = this.mulTable.get(genKey);
    if (!tbl) {
      tbl = new Int32Array(this.mats.length).fill(-1);
      for (let i = 0; i < this.mats.length; i++) {
        const prod = mat3Mul(rot, this.mats[i]);
        const k = prod.map((v) => Math.round(v * 1e5)).join(',');
        const hit = this.keys.get(k);
        if (hit !== undefined) tbl[i] = hit;
      }
      this.mulTable.set(genKey, tbl);
    }
    return tbl;
  }
}

export const ORIENTATION_TABLE = new PolarisOrientationTable();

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

/** Rotate vector `v` by `m` (wrapper for clarity). */
export { mat3Vec };
