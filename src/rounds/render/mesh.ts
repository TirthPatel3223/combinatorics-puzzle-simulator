/** Building triangles: strips between rings of points, with normals that run smoothly within a strip. */
import type { Vec3 } from '../../puzzle/vec';

export interface BuiltPart {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** Per corner: index into the spec's colours, -1 for the plastic. */
  readonly paint: Int32Array;
}

export class MeshBuilder {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly i: number[] = [];
  private readonly c: number[] = [];

  /** Triangles over some points; `flip` turns them round. */
  add(points: readonly Vec3[], triangles: readonly number[], paint: number, flip = false): void {
    const from = this.c.length;
    const sum = new Float64Array(points.length * 3);
    for (let t = 0; t < triangles.length; t += 3) {
      const [a, x, y] = [triangles[t], triangles[t + 1], triangles[t + 2]];
      const [b, c] = flip ? [y, x] : [x, y];
      const [p, q, r] = [points[a], points[b], points[c]];
      const [u, v] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]];
      const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (Math.hypot(...m) < 1e-12) continue;
      for (const k of [a, b, c]) for (let j = 0; j < 3; j++) sum[3 * k + j] += m[j];
      this.i.push(from + a, from + b, from + c);
    }
    points.forEach((p, k) => {
      const l = Math.hypot(sum[3 * k], sum[3 * k + 1], sum[3 * k + 2]) || 1;
      this.p.push(...p);
      this.n.push(sum[3 * k] / l, sum[3 * k + 1] / l, sum[3 * k + 2] / l);
      this.c.push(paint);
    });
  }

  /** Skins rings of equally many points, each closed unless `open`; a ring may be a single point. The outside is to the right of the way along a ring, seen with the next ring above. */
  skin(rings: readonly (readonly Vec3[])[], paint: number, { open = false, flip = false } = {}): void {
    const points = rings.flat();
    const triangles: number[] = [];
    let from = 0;
    for (let k = 0; k + 1 < rings.length; k++) {
      const [a, b] = [rings[k], rings[k + 1]];
      const next = from + a.length;
      const n = Math.max(a.length, b.length);
      for (let i = 0; i + (open ? 1 : 0) < n; i++) {
        const j = (i + 1) % n;
        if (a.length > 1) triangles.push(from + i, from + j, b.length > 1 ? next + j : next);
        if (b.length > 1) triangles.push(a.length > 1 ? from + i : from, next + j, next + i);
      }
      from = next;
    }
    this.add(points, triangles, paint, flip);
  }

  done(): BuiltPart {
    return { positions: Float32Array.from(this.p), normals: Float32Array.from(this.n), indices: Uint32Array.from(this.i), paint: Int32Array.from(this.c) };
  }
}

/** The larger of some numbers, rounded off where two of them are nearly alike. */
export const softMax = (values: readonly number[], k: number): number =>
  values.reduce((a, b) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + (h * h * k) / 4;
  });

/** How far `f` stays below 0 from t = 0 on. */
export function reach(f: (t: number) => number, most: number, step = most / 80): number {
  let t = 0;
  while (t < most && f(t + step) < 0) t += step;
  let [lo, hi] = [t, t + step];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}
