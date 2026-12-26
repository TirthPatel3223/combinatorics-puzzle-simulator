/** Do two pieces run into each other during a turn? For joined puzzles, whose parts reach past each other's cuts. */

import { type Vec3, cross, dot, mat3Vec, scale, sub } from '../puzzle/vec';
import { type Poly, cornersOf } from './geom';
import type { Model } from './model';
import { type State, type Turn, angleOf, move, turnMatrix } from './state';

interface Solid {
  readonly pts: readonly Vec3[];
  readonly normals: readonly Vec3[];
  readonly edges: readonly Vec3[];
}

const directions = (list: readonly Vec3[]): Vec3[] => {
  const out: Vec3[] = [];
  for (const v of list) {
    const l = Math.hypot(...v);
    if (l < 1e-6) continue;
    const n = scale(v, 1 / l);
    if (!out.some((o) => Math.abs(dot(o, n)) > 1 - 1e-7)) out.push(n);
  }
  return out;
};

const solidOf = (poly: Poly): Solid => ({
  pts: cornersOf(poly),
  normals: directions(poly.map((f) => f.n)),
  edges: directions(poly.flatMap((f) => f.pts.map((p, i) => sub(f.pts[(i + 1) % f.pts.length], p)))),
});

const span = (pts: readonly Vec3[], n: Vec3): [number, number] => {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) {
    const h = dot(p, n);
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  return [lo, hi];
};

/** Deeper into each other than `tol`, by separating axes. */
function overlap(a: Solid, b: Solid, tol: number): boolean {
  const apart = (n: Vec3) => {
    const [x, y] = [span(a.pts, n), span(b.pts, n)];
    return Math.min(x[1], y[1]) - Math.max(x[0], y[0]) <= tol;
  };
  if (a.normals.some(apart) || b.normals.some(apart)) return false;
  for (const u of a.edges) for (const v of b.edges) {
    const n = cross(u, v);
    const l = Math.hypot(...n);
    if (l > 1e-4 && apart(scale(n, 1 / l))) return false;
  }
  return true;
}

/** Degrees between two looks at a turn. */
const LOOK = 5;

export class Collider {
  private readonly solids: readonly (readonly Solid[])[];
  private readonly memo = new Map<string, boolean>();

  constructor(
    private readonly model: Model,
    /** Pieces may touch and graze by this much, as real ones with rounded edges do. */
    private readonly tol = 0.04,
  ) {
    this.solids = model.pieces.map((p) => (p.hidden ? [] : p.cells.map(solidOf)));
  }

  /** The first two pieces that meet: one that turns, one that stays. Null when the way is free. */
  meet(state: State, { grip, steps }: Turn, moving: readonly number[]): readonly [number, number] | null {
    const { model } = this;
    const g = model.spec.grips[grip];
    const inside = new Set(moving);
    const back = g.frame === undefined ? 0 : model.motions.inv(state.at[g.frame]);
    const rel = (i: number) => model.motions.mul(back, state.at[i]);
    const mine = (i: number) => g.body !== undefined && !!model.pieces[i].parts?.some((q) => q.body === g.body);
    const still = model.pieces.flatMap((_, j) => (inside.has(j) || !this.solids[j].length ? [] : [j]));
    for (const i of moving) {
      if (!this.solids[i].length) continue;
      for (const j of still) {
        // The layers of one puzzle keep to their own sides of the cut.
        if (mine(i) && mine(j)) continue;
        const key = `${grip}|${steps}|${i}|${rel(i)}|${j}|${rel(j)}`;
        let hit = this.memo.get(key);
        if (hit === undefined) this.memo.set(key, (hit = this.pair(grip, steps, i, rel(i), j, rel(j))));
        if (hit) return [i, j];
      }
    }
    return null;
  }

  private pair(grip: number, steps: number, i: number, ri: number, j: number, rj: number): boolean {
    const g = this.model.spec.grips[grip];
    const c = g.centre ?? [0, 0, 0];
    const u = scale(g.axis, 1 / Math.hypot(...g.axis));
    const put = (s: Solid, id: number): Solid => {
      const m = this.model.motions.get(id);
      return { pts: s.pts.map((p) => sub(move(m, p), c)), normals: s.normals.map((n) => mat3Vec(m.r, n)), edges: s.edges.map((n) => mat3Vec(m.r, n)) };
    };
    /** Heights along the axis and distances from it. */
    const ring = (s: Solid): [number, number, number, number] => {
      const [lo, hi] = span(s.pts, u);
      const flat = s.pts.map((p) => sub(p, scale(u, dot(p, u))));
      return [lo, hi, nearest(flat, u), Math.max(...flat.map((p) => Math.hypot(...p)))];
    };
    const total = angleOf(g, steps);
    const n = Math.max(1, Math.ceil(Math.abs((total * 180) / Math.PI) / LOOK));
    for (const a0 of this.solids[i]) {
      const a = put(a0, ri);
      const ra = ring(a);
      for (const b0 of this.solids[j]) {
        const b = put(b0, rj);
        const rb = ring(b);
        if (Math.min(ra[1], rb[1]) - Math.max(ra[0], rb[0]) <= this.tol || Math.min(ra[3], rb[3]) - Math.max(ra[2], rb[2]) <= this.tol) continue;
        for (let k = 1; k <= n; k++) {
          const r = turnMatrix(u, (total * k) / n);
          const t = { pts: a.pts.map((p) => mat3Vec(r, p)), normals: a.normals.map((p) => mat3Vec(r, p)), edges: a.edges.map((p) => mat3Vec(r, p)) };
          if (overlap(t, b, this.tol)) return true;
        }
      }
    }
    return false;
  }

  /** Two pieces of different puzzles in the same place, as things stand. */
  crowded(state: State): readonly [number, number] | null {
    const at = this.solids.map((list, i) => list.map((s): Solid => {
      const m = state.motion(i);
      return { pts: s.pts.map((p) => move(m, p)), normals: s.normals.map((n) => mat3Vec(m.r, n)), edges: s.edges.map((n) => mat3Vec(m.r, n)) };
    }));
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      if (at[i].some((a) => at[j].some((b) => overlap(a, b, this.tol)))) return [i, j];
    }
    return null;
  }
}

/** Distance from the axis to the hull of points in a plane through the origin. */
function nearest(flat: readonly Vec3[], u: Vec3): number {
  // Inside when no line through the origin has all points on one side.
  let far = 0;
  for (const p of flat) {
    const l = Math.hypot(...p);
    if (l < 1e-9) return 0;
    // Try the directions towards every point and square to every edge between two of them.
    far = Math.max(far, Math.min(...flat.map((q) => dot(q, p) / l)));
    for (const q of flat) {
      const e = cross(sub(q, p), u);
      const k = Math.hypot(...e);
      if (k > 1e-9) for (const s of [1, -1]) far = Math.max(far, Math.min(...flat.map((x) => (s * dot(x, e)) / k)));
    }
  }
  return far;
}
