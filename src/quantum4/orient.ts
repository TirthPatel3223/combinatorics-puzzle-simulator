import { IDENTITY3, type Mat3, type Vec3, axisAngleMat3, mat3Mul } from '../puzzle/vec';
import { type AxisId } from './config';
import { axisNormal } from './geometry';

/**
 * Exact discrete stops for mf8 Quantum Cube V4 (`hubo5563` / physical specs):
 * - Face stops (45° increments): +-45°, +-90°, +-135°, 180°
 * - Edge stops (8-stop octant group):
 *     +-1 -> +-arccos(1/3)  (~+-70.528779°)
 *     +-q -> +-90°
 *     +-2 -> +-arccos(-1/3) (~+-109.471221°)
 *      h  -> 180°
 */
export type EdgeStop = '1+' | '1-' | 'q+' | 'q-' | '2+' | '2-' | '2';

export const JUMBLE_ANG_1 = Math.acos(1 / 3);
export const JUMBLE_ANG_2 = Math.acos(-1 / 3);
const S8 = (2 * Math.SQRT2) / 3; // sin(arccos(1/3)) = sin(arccos(-1/3))

export const EDGE_STOP_RADIANS: Record<EdgeStop, number> = {
  '1+': JUMBLE_ANG_1,
  '1-': -JUMBLE_ANG_1,
  'q+': Math.PI / 2,
  'q-': -Math.PI / 2,
  '2+': JUMBLE_ANG_2,
  '2-': -JUMBLE_ANG_2,
  '2': Math.PI,
};

/** Exact `(cos, sin)` for face turns (`steps * 45°` clockwise looking from outside). */
export function faceCosSin45(stepsCW: number): readonly [number, number] {
  const k = (((-stepsCW) % 8) + 8) % 8;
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

/** Exact `(cos, sin)` for right-handed rotation around `normal` corresponding to clockwise `stop` looking from outside. */
export function edgeCosSin(stop: EdgeStop): readonly [number, number] {
  // Looking from outside `+normal`, CW rotation corresponds to negative right-handed angle.
  switch (stop) {
    case '1+':
      return [1 / 3, -S8];
    case '1-':
      return [1 / 3, S8];
    case 'q+':
      return [0, -1];
    case 'q-':
      return [0, 1];
    case '2+':
      return [-1 / 3, -S8];
    case '2-':
      return [-1 / 3, S8];
    case '2':
      return [-1, 0];
  }
}

function rodrigues(n: Vec3, c: number, s: number): Mat3 {
  const [x, y, z] = n;
  const t = 1 - c;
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

export function faceTurnMat3(stepsCW: number, n: Vec3): Mat3 {
  const [c, s] = faceCosSin45(stepsCW);
  return rodrigues(n, c, s);
}

export function edgeTurnMat3(stop: EdgeStop, n: Vec3): Mat3 {
  const [c, s] = edgeCosSin(stop);
  return rodrigues(n, c, s);
}

/** Rotation matrix for continuous animation angle (CW viewed from outside `+n`). */
export function axisTurnAngleMat3(axis: AxisId, cwAngleRad: number): Mat3 {
  return axisAngleMat3(axisNormal(axis), -cwAngleRad);
}

/** SO(3) orientation interning table preventing floating-point drift across infinite jumble turns. */
export class OrientationTable {
  private readonly mats: Mat3[] = [IDENTITY3];
  private readonly keys = new Map<string, number>([[OrientationTable.key(IDENTITY3), 0]]);
  private readonly products = new Map<number, Map<number, number>>();

  private static key(m: Mat3): string {
    let s = '';
    for (let i = 0; i < 9; i++) s += Math.round(m[i] * 1e5) + ',';
    return s;
  }

  get size(): number {
    return this.mats.length;
  }

  get(id: number): Mat3 {
    return this.mats[id];
  }

  intern(m: Mat3): number {
    const k = OrientationTable.key(m);
    const hit = this.keys.get(k);
    if (hit !== undefined) return hit;
    for (let i = 0; i < this.mats.length; i++) {
      const e = this.mats[i];
      let same = true;
      for (let j = 0; j < 9; j++) {
        if (Math.abs(e[j] - m[j]) > 1e-7) {
          same = false;
          break;
        }
      }
      if (same) {
        this.keys.set(k, i);
        return i;
      }
    }
    this.mats.push(m);
    this.keys.set(k, this.mats.length - 1);
    return this.mats.length - 1;
  }

  /** Id of `rot * mats[id]`, where `rotId` comes from `intern(rot)`: one lookup per moved piece. */
  compose(rotId: number, id: number): number {
    let byId = this.products.get(rotId);
    if (!byId) this.products.set(rotId, (byId = new Map()));
    let out = byId.get(id);
    if (out === undefined) {
      out = this.intern(mat3Mul(this.mats[rotId], this.mats[id]));
      byId.set(id, out);
    }
    return out;
  }
}

export function rotateVec3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}
