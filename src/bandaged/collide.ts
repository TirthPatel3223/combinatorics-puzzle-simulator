/** Do two pieces run into each other during a turn? For joined puzzles, whose parts reach past each other's cuts. */

import { type Vec3, add, cross, dot, mat3Vec, scale, sub } from '../puzzle/vec';
import { type Poly, cornersOf } from './geom';
import type { Model } from './model';
import type { Spec } from './spec';
import { type State, type Turn, angleOf, move, turnMatrix } from './state';

interface Solid {
  readonly pts: readonly Vec3[];
  readonly normals: readonly Vec3[];
  readonly edges: readonly Vec3[];
}

/** A solid about the axis of a part: its heights along it, how near and far it is, and the ball round it. */
interface Seen extends Solid {
  readonly lo: number;
  readonly hi: number;
  readonly near: number;
  readonly far: number;
  readonly mid: Vec3;
  readonly size: number;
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
  private readonly memo = new Map<number, Map<number, boolean>>();
  private readonly views = new Map<number, readonly Seen[]>();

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
    const mine = (i: number) => g.body !== undefined && !!model.pieces[i].parts?.some((q) => q.body === g.body);
    const still = model.pieces.flatMap((_, j) => (inside.has(j) || !this.solids[j].length ? [] : [[j, model.motions.mul(back, state.at[j]), mine(j)] as const]));
    const way = Math.sign(steps);
    const step = this.step(grip, way);
    const turning = moving.filter((i) => this.solids[i].length).map((i) => [i, model.motions.mul(back, state.at[i]), mine(i)] as const);
    // A long turn is made of single steps, so that most answers are known already.
    let by = 0;
    for (let k = 0; k < Math.abs(steps); k++) {
      for (const [i, ri, a] of turning) {
        const at = model.motions.mul(by, ri);
        for (const [j, rj, b] of still) {
          // The layers of one puzzle keep to their own sides of the cut.
          if (a && b) continue;
          const two = ((grip * 2 + (way > 0 ? 1 : 0)) * 1024 + i) * 1024 + j;
          let known = this.memo.get(two);
          if (!known) this.memo.set(two, (known = new Map()));
          const key = at * 2 ** 24 + rj;
          let hit = known.get(key);
          if (hit === undefined) known.set(key, (hit = this.pair(grip, way, i, at, j, rj)));
          if (hit) return [i, j];
        }
      }
      by = model.motions.mul(step, by);
    }
    return null;
  }

  /** One step of a part as a motion, when its frame is at home. */
  private step(grip: number, way: number): number {
    const g = this.model.spec.grips[grip];
    const r = turnMatrix(g.axis, angleOf(g, way));
    const c = g.centre ?? [0, 0, 0];
    return this.model.motions.intern({ r, t: sub(c, mat3Vec(r, c)) });
  }

  /** The solids of a piece in some place, seen from the axis of a part. */
  private seen(grip: number, i: number, id: number): readonly Seen[] {
    const key = (grip * 1024 + i) * 2 ** 24 + id;
    let out = this.views.get(key);
    if (out) return out;
    const g = this.model.spec.grips[grip];
    const c = g.centre ?? [0, 0, 0];
    const u = scale(g.axis, 1 / Math.hypot(...g.axis));
    const m = this.model.motions.get(id);
    out = this.solids[i].map((s): Seen => {
      const pts = s.pts.map((p) => sub(move(m, p), c));
      const [lo, hi] = span(pts, u);
      const flat = pts.map((p) => sub(p, scale(u, dot(p, u))));
      const mid = scale(pts.reduce(add), 1 / pts.length);
      return {
        pts, normals: s.normals.map((n) => mat3Vec(m.r, n)), edges: s.edges.map((n) => mat3Vec(m.r, n)),
        lo, hi, near: nearest(flat, u), far: Math.max(...flat.map((p) => Math.hypot(...p))), mid, size: Math.max(...pts.map((p) => Math.hypot(...sub(p, mid)))),
      };
    });
    this.views.set(key, out);
    return out;
  }

  private pair(grip: number, way: number, i: number, ri: number, j: number, rj: number): boolean {
    const g = this.model.spec.grips[grip];
    const u = scale(g.axis, 1 / Math.hypot(...g.axis));
    const total = angleOf(g, way);
    const n = Math.max(1, Math.ceil(Math.abs((total * 180) / Math.PI) / LOOK));
    const { tol } = this;
    for (const a of this.seen(grip, i, ri)) for (const b of this.seen(grip, j, rj)) {
      if (Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo) <= tol || Math.min(a.far, b.far) - Math.max(a.near, b.near) <= tol) continue;
      for (let k = 1; k <= n; k++) {
        const r = turnMatrix(u, (total * k) / n);
        const mid = mat3Vec(r, a.mid);
        if (Math.hypot(mid[0] - b.mid[0], mid[1] - b.mid[1], mid[2] - b.mid[2]) >= a.size + b.size) continue;
        const t = { pts: a.pts.map((p) => mat3Vec(r, p)), normals: a.normals.map((p) => mat3Vec(r, p)), edges: a.edges.map((p) => mat3Vec(r, p)) };
        if (overlap(t, b, tol)) return true;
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

const colliders = new WeakMap<Model, Collider>();

/** Turns stop where a part of one puzzle would run into another. */
export function clear(tol?: number): NonNullable<Spec['rule']> {
  return (state, grip, steps) => {
    let c = colliders.get(state.model);
    if (!c) colliders.set(state.model, (c = new Collider(state.model, tol)));
    const hit = c.meet(state, { grip, steps }, state.members(grip) ?? []);
    if (!hit) return null;
    const { spec, pieces } = state.model;
    const own = spec.grips[grip].body;
    const other = hit.flatMap((i) => pieces[i].parts ?? []).find((p) => p.body !== own)?.body ?? 0;
    return `${spec.grips[grip].name} would run into the ${spec.bodies![other].title.toLowerCase()}`;
  };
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
