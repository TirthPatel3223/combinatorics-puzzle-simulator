import { type Mat3, type Vec3, axisAngleMat3, cross, IDENTITY3, mat3Mul, normalize } from '../puzzle/vec';
import { SQRT3 } from './config';

const HALF = 0.5;
const S2 = Math.SQRT1_2;
const S3_2 = SQRT3 * 0.5;
const C15 = Math.cos(Math.PI / 12);
const S15 = Math.sin(Math.PI / 12);

const COS_SIN_15: readonly (readonly [number, number])[] = [
  [1, 0],        // 0°
  [C15, S15],    // 15°
  [S3_2, HALF],  // 30°
  [S2, S2],      // 45°
  [HALF, S3_2],  // 60°
  [S15, C15],    // 75°
  [0, 1],        // 90°
  [-S15, C15],   // 105°
  [-HALF, S3_2], // 120°
  [-S2, S2],     // 135°
  [-S3_2, HALF], // 150°
  [-C15, S15],   // 165°
  [-1, 0],       // 180°
  [-C15, -S15],  // 195°
  [-S3_2, -HALF],// 210°
  [-S2, -S2],    // 225°
  [-HALF, -S3_2],// 240°
  [-S15, -C15],  // 255°
  [0, -1],       // 270°
  [S15, -C15],   // 285°
  [HALF, -S3_2], // 300°
  [S2, -S2],     // 315°
  [S3_2, -HALF], // 330°
  [C15, -S15],   // 345°
];

/** Exact (cos, sin) for `ticks15 * 15°` right-handed rotation around +axis. */
export function exactCosSin15(ticks15: number): readonly [number, number] {
  const k = ((ticks15 % 24) + 24) % 24;
  return COS_SIN_15[k];
}

/** Exact 3x3 rotation matrix around cardinal `axis` (0=X,1=Y,2=Z) by `ticks15 * 15°` right-handed. */
export function axisTurnMat3(axis: 0 | 1 | 2, ticks15: number): Mat3 {
  const [c, s] = exactCosSin15(ticks15);
  if (axis === 0) {
    return [1, 0, 0, 0, c, -s, 0, s, c];
  }
  if (axis === 1) {
    return [c, 0, s, 0, 1, 0, -s, 0, c];
  }
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

/** Smooth animation rotation matrix around cardinal `axis` by `angleRad` right-handed. */
export function axisTurnAngleMat3(axis: 0 | 1 | 2, angleRad: number): Mat3 {
  const n: Vec3 = axis === 0 ? [1, 0, 0] : axis === 1 ? [0, 1, 0] : [0, 0, 1];
  return axisAngleMat3(n, angleRad);
}

function orthonormalizeMat3(m: Mat3): Mat3 {
  const c0: Vec3 = normalize([m[0], m[3], m[6]]);
  const c1Raw: Vec3 = [m[1], m[4], m[7]];
  const d01 = c0[0] * c1Raw[0] + c0[1] * c1Raw[1] + c0[2] * c1Raw[2];
  const c1: Vec3 = normalize([c1Raw[0] - d01 * c0[0], c1Raw[1] - d01 * c0[1], c1Raw[2] - d01 * c0[2]]);
  const c2: Vec3 = cross(c0, c1);
  return [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
}

/** SO(3) orientation interning table supporting arbitrary composed 30°/45°/90° rotations. */
export class OrientationTable {
  private readonly mats: Mat3[] = [IDENTITY3];
  private readonly eps: number;

  constructor(eps = 1e-6) {
    this.eps = eps;
  }

  intern(m: Mat3): number {
    for (let i = 0; i < this.mats.length; i++) {
      const o = this.mats[i];
      let same = true;
      for (let j = 0; j < 9; j++) {
        if (Math.abs(o[j] - m[j]) >= this.eps) {
          same = false;
          break;
        }
      }
      if (same) return i;
    }
    this.mats.push(orthonormalizeMat3(m));
    return this.mats.length - 1;
  }

  get(idx: number): Mat3 {
    return this.mats[idx];
  }

  compose(rot: Mat3, idx: number): number {
    return this.intern(mat3Mul(rot, this.mats[idx]));
  }

  isIdentity(idx: number): boolean {
    return idx === 0;
  }

  get size(): number {
    return this.mats.length;
  }
}

export function rotateVec3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}
