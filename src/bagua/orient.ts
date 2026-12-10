import { type Mat3, type Vec3, axisAngleMat3, IDENTITY3, mat3Mul } from '../puzzle/vec';
import { FACES } from './geometry';
import { type FaceId } from './config';

/**
 * Exact (cos, sin) pairs for integer multiples of 45° (`step * 45°`, right-handed angle `theta`).
 * Using exact `Math.SQRT1_2` prevents floating drift on 45° / 90° / 135° / 180° turns.
 */
export function exactCosSin45(stepCW: number): readonly [number, number] {
  // Looking at a face from outside (+n), a clockwise step rotates by -step * 45° about +n.
  const k = (((-stepCW) % 8) + 8) % 8;
  const s = Math.SQRT1_2;
  switch (k) {
    case 0:
      return [1, 0];
    case 1:
      return [s, s];
    case 2:
      return [0, 1];
    case 3:
      return [-s, s];
    case 4:
      return [-1, 0];
    case 5:
      return [-s, -s];
    case 6:
      return [0, -1];
    case 7:
      return [s, -s];
    default:
      return [1, 0];
  }
}

/**
 * Exact 3x3 rotation matrix for a clockwise face turn of `steps * 45°`.
 * Looking at the face from outside (`+n`), positive `steps` turns clockwise (`U+`, `U`, `U2`, ...).
 */
export function faceTurnMat3(face: FaceId, steps: number): Mat3 {
  const n = FACES[face].normal;
  const [c, s] = exactCosSin45(steps);
  const t = 1 - c;
  const [x, y, z] = n;
  return [
    t * x * x + c,
    t * x * y - s * z,
    t * x * z + s * y,
    t * x * y + s * z,
    t * y * y + c,
    t * y * z - s * x,
    t * x * z - s * y,
    t * y * z + s * x,
    t * z * z + c,
  ];
}

/** Smooth animation rotation matrix for `angleRad` clockwise as viewed from outside `+face`. */
export function faceTurnAngleMat3(face: FaceId, angleRad: number): Mat3 {
  return axisAngleMat3(FACES[face].normal, -angleRad);
}

/** Arbitrary-angle orientation interning table (45° face turns generate a dense infinite subgroup of SO(3)). */
export class OrientationTable {
  private readonly mats: Mat3[] = [IDENTITY3];
  private readonly eps: number;

  constructor(eps = 1e-8) {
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
    this.mats.push(m);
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
