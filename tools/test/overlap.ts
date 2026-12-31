/**
 * How much of each other placed solids take up, for tests that no two parts of a puzzle are in one place.
 *
 * A puzzle is the same few shapes over and over, and most pairs lie to each other just as some other pair does. Each shape is
 * therefore cut with another only once for every way they lie to each other, and not at all if a plane fits between them.
 */
import type { Manifold, Mat4 } from 'manifold-3d';
import type { Mat3 } from '../../src/puzzle/vec';

/** Two poses closer than this are one: rounding noise lies far below it, any real difference far above. */
const SAME = 1e-9;

/** A shape where a rigid motion takes it. The motion is a matrix as manifold takes it: column by column. */
export interface Placed {
  readonly shape: Manifold;
  readonly at: ArrayLike<number>;
}

/** A rotation as such a matrix. */
export const mat4Of = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

/** The solid after a further rotation. */
export const turned = ({ shape, at }: Placed, m: Mat3): Placed => ({
  shape,
  at: Array.from({ length: 16 }, (_, i) => (i % 4 === 3 ? at[i] : m[3 * (i % 4)] * at[i - (i % 4)] + m[3 * (i % 4) + 1] * at[i - (i % 4) + 1] + m[3 * (i % 4) + 2] * at[i - (i % 4) + 2])),
});

/** Where b lies as seen from a. */
function seenFrom(a: ArrayLike<number>, b: ArrayLike<number>): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) {
    const v = [0, 1, 2].map((r) => b[4 * c + r] - (c === 3 ? a[12 + r] : 0));
    for (let r = 0; r < 3; r++) out[4 * c + r] = a[4 * r] * v[0] + a[4 * r + 1] * v[1] + a[4 * r + 2] * v[2];
  }
  out[15] = 1;
  return out as Mat4;
}

/** Whether some plane has all points of p on one side and all of q, moved by m, on the other. Finds most such planes, never a wrong one. */
export function apart(p: Float64Array, q: Float64Array, m: ArrayLike<number>): boolean {
  const moved = new Float64Array(q.length);
  for (let i = 0; i < q.length; i += 3) for (let r = 0; r < 3; r++) moved[i + r] = m[r] * q[i] + m[4 + r] * q[i + 1] + m[8 + r] * q[i + 2] + m[12 + r];
  // Gilbert's walk to the point of the difference of the two hulls that is nearest to the origin: v is where it stands.
  let v = [moved[0] - p[0], moved[1] - p[1], moved[2] - p[2]];
  for (let step = 0; step < 40; step++) {
    const size = Math.hypot(v[0], v[1], v[2]);
    if (size < SAME) return false;
    let far = -Infinity;
    let near = Infinity;
    let [i, j] = [0, 0];
    for (let k = 0; k < p.length; k += 3) {
      const d = v[0] * p[k] + v[1] * p[k + 1] + v[2] * p[k + 2];
      if (d > far) [far, i] = [d, k];
    }
    for (let k = 0; k < moved.length; k += 3) {
      const d = v[0] * moved[k] + v[1] * moved[k + 1] + v[2] * moved[k + 2];
      if (d < near) [near, j] = [d, k];
    }
    if (near >= far) return true;
    const e = [0, 1, 2].map((r) => moved[j + r] - p[i + r] - v[r]);
    const t = -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]);
    if (!(t > 1e-9)) return false;
    v = v.map((x, r) => x + Math.min(1, t) * e[r]);
  }
  return false;
}

/** What two solids have in common: its volume and its surface. */
export interface Shared {
  readonly volume: number;
  readonly area: number;
}
const NOTHING: Shared = { volume: 0, area: 0 };

/** Remembers what it has measured; keep one for as long as the shapes are the same. The shapes must not be deleted before. */
export class Overlaps {
  private readonly shapes = new Map<Manifold, { id: number; corners: Float64Array }>();
  private readonly known = new Map<string, Shared>();
  /** Pairs that had to be cut. */
  cuts = 0;

  private look(shape: Manifold): { id: number; corners: Float64Array } {
    let s = this.shapes.get(shape);
    if (!s) {
      const hull = shape.hull();
      const { numProp, vertProperties: v } = hull.getMesh();
      const corners = new Float64Array((v.length / numProp) * 3);
      for (let i = 0; i < corners.length / 3; i++) for (let r = 0; r < 3; r++) corners[3 * i + r] = v[i * numProp + r];
      hull.delete();
      this.shapes.set(shape, (s = { id: this.shapes.size, corners }));
    }
    return s;
  }

  /** The volume that a and b share. */
  volume(a: Placed, b: Placed): number {
    return this.shared(a, b).volume;
  }

  shared(a: Placed, b: Placed): Shared {
    let [s, t] = [this.look(a.shape), this.look(b.shape)];
    if (s.id > t.id) [a, b, s, t] = [b, a, t, s];
    let m = seenFrom(a.at, b.at);
    const keyOf = (x: Mat4) => x.map((n) => Math.round(n / SAME) + 0).join();
    let key = keyOf(m);
    if (s === t) {
      // Of two of a kind either may be the first.
      const back = seenFrom(b.at, a.at);
      const other = keyOf(back);
      if (other < key) [key, m] = [other, back];
    }
    key = `${s.id} ${t.id} ${key}`;
    let v = this.known.get(key);
    if (v === undefined) {
      v = NOTHING;
      if (s.corners.length && t.corners.length && !apart(s.corners, t.corners, m)) {
        this.cuts++;
        const there = b.shape.transform(m);
        const both = a.shape.intersect(there);
        v = { volume: both.volume(), area: both.surfaceArea() };
        both.delete();
        there.delete();
      }
      this.known.set(key, v);
    }
    return v;
  }
}
