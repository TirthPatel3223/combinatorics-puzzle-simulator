import { IDENTITY3, type Mat3, type Vec3, cross, dot, mat3Mul } from '../puzzle/vec';

/**
 * Piece orientations as interned SO(3) matrix IDs.
 * Every reachable piece orientation stays numerically anchored by deduplicating within 1e-6,
 * preventing floating-point drift over long scrambles and solves.
 */
export class OrientationTable {
  private readonly mats: Mat3[] = [IDENTITY3];
  private readonly keys = new Map<string, number>([[OrientationTable.key(IDENTITY3), 0]]);
  private readonly products = new Map<string, number>();

  static readonly IDENTITY = 0;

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
      for (let j = 0; j < 9 && same; j++) {
        if (Math.abs(e[j] - m[j]) > 1e-6) same = false;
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

  mul(a: number, b: number): number {
    const k = `${a},${b}`;
    const hit = this.products.get(k);
    if (hit !== undefined) return hit;
    const id = this.intern(mat3Mul(this.mats[a], this.mats[b]));
    this.products.set(k, id);
    return id;
  }
}

/** Right-handed Rodrigues rotation matrix around unit axis `a` by angle `angle` (radians). */
export function rotation(a: Vec3, angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  const [x, y, z] = a;
  return [
    t * x * x + c, t * x * y - s * z, t * x * z + s * y,
    t * x * y + s * z, t * y * y + c, t * y * z - s * x,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c,
  ];
}

/**
 * Signed angle in (-pi, pi] rotating `from` onto `to` about unit axis `a`, assuming
 * `dot(from, a) ≈ dot(to, a)` and neither lies on `a`. Returns null otherwise.
 */
export function aligningAngle(a: Vec3, from: Vec3, to: Vec3): number | null {
  const z1 = dot(from, a);
  const z2 = dot(to, a);
  if (Math.abs(z1 - z2) > 1e-3) return null;
  const fx = from[0] - z1 * a[0];
  const fy = from[1] - z1 * a[1];
  const fz = from[2] - z1 * a[2];
  const lf = Math.hypot(fx, fy, fz);
  const tx = to[0] - z2 * a[0];
  const ty = to[1] - z2 * a[1];
  const tz = to[2] - z2 * a[2];
  const lt = Math.hypot(tx, ty, tz);
  if (lf < 1e-4 || lt < 1e-4) return null;
  const ux = fx / lf, uy = fy / lf, uz = fz / lf;
  const vx = tx / lt, vy = ty / lt, vz = tz / lt;
  const q = cross(a, [ux, uy, uz]);
  return Math.atan2(vx * q[0] + vy * q[1] + vz * q[2], vx * ux + vy * uy + vz * uz);
}
