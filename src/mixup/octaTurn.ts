import { type Mat3, type Vec3, cross, dot, length, scale, sub } from '../puzzle/vec';
import { type SliceSpec } from './geometry';
import { axisTurnAngleMat3, rotateVec3 } from './orient';
import { type PieceDef } from './pieces';

/**
 * Turning rule of the octahedral Mixups. Outside the cube the pieces are wider than their slot, so a piece standing at
 * 45 degrees can lean over a neighbouring layer. The real puzzles still turn there as long as nothing hits: a review of
 * the II says a second middle turn "only goes forward or backward by 45 degrees before the center hits on the back edge
 * piece". So a turn is legal when nothing runs into anything on the way by more than the play in the plastic.
 */

/**
 * Sweep step in degrees; every stop (30, 45, 90) is a multiple. Whatever blocks a turn does so over a wide angle: over
 * random walks on all seven puzzles 15 and 5 degree steps gave the same answer for every turn (tests/mixup/octahedral.test.ts).
 */
export const SWEEP_DEG = 15;

interface Body {
  readonly verts: readonly Vec3[];
  readonly normals: readonly Vec3[];
  readonly edges: readonly Vec3[];
}

const bodies = new WeakMap<PieceDef, Body>();
function body(p: PieceDef): Body {
  let b = bodies.get(p);
  if (!b) {
    const edges: Vec3[] = [];
    const normals: Vec3[] = [];
    const isNew = (list: readonly Vec3[], v: Vec3) => !list.some((w) => Math.abs(dot(v, w)) > 1 - 1e-6);
    for (const f of p.poly.faces) {
      if (isNew(normals, f.plane.n)) normals.push(f.plane.n);
      f.verts.forEach((v, i) => {
        const e = sub(p.poly.vertices[f.verts[(i + 1) % f.verts.length]], p.poly.vertices[v]);
        const l = length(e);
        if (l > 1e-7 && isNew(edges, scale(e, 1 / l))) edges.push(scale(e, 1 / l));
      });
    }
    bodies.set(p, (b = { verts: p.poly.vertices, normals, edges }));
  }
  return b;
}

/**
 * How deep two convex bodies are in each other (0 when apart): the least shift that would part them. Stops at the first
 * direction that shows them no deeper than `enough`, which answers "is it deeper?" without the exact number.
 */
export function overlapDepth(a: PieceDef, ra: Mat3, b: PieceDef, rb: Mat3, enough = 0): number {
  const A = body(a);
  const B = body(b);
  const va = A.verts.map((v) => rotateVec3(ra, v));
  const vb = B.verts.map((v) => rotateVec3(rb, v));
  let best = Infinity;
  /** Returns false when the axis shows the bodies apart, or closer than matters. */
  const along = (n: Vec3): boolean => {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const v of va) { const t = dot(v, n); if (t < a0) a0 = t; if (t > a1) a1 = t; }
    for (const v of vb) { const t = dot(v, n); if (t < b0) b0 = t; if (t > b1) b1 = t; }
    best = Math.min(best, a1 - b0, b1 - a0);
    return best > enough;
  };
  for (const n of A.normals) if (!along(rotateVec3(ra, n))) return Math.max(0, best);
  for (const n of B.normals) if (!along(rotateVec3(rb, n))) return Math.max(0, best);
  const eb = B.edges.map((e) => rotateVec3(rb, e));
  for (const e of A.edges) {
    const u = rotateVec3(ra, e);
    for (const w of eb) {
      const x = cross(u, w);
      const l = length(x);
      if (l > 1e-5 && !along(scale(x, 1 / l))) return Math.max(0, best);
    }
  }
  return best;
}

/** Remembers, for one puzzle, how deep each pair of pieces gets at each angle: the same few pairs meet over and over. */
export class OctaSweeper {
  private readonly depths = new Map<string, number>();
  private readonly spans = new Map<string, readonly [number, number]>();
  /** Convex parts by rigid piece. */
  readonly units: readonly (readonly number[])[];
  private readonly centroids: readonly Vec3[];

  constructor(private readonly pieces: readonly PieceDef[], private readonly play: number, private readonly stepDeg = SWEEP_DEG) {
    const byGroup = new Map<string, number[]>();
    pieces.forEach((p, i) => {
      const key = p.group === undefined ? `p${i}` : `g${p.group}`;
      const list = byGroup.get(key);
      if (list) list.push(i);
      else byGroup.set(key, [i]);
    });
    this.units = [...byGroup.values()];
    this.centroids = this.units.map((u) => {
      const s = u.map((i) => pieces[i].poly.centroid);
      return scale(s.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]] as Vec3), 1 / s.length);
    });
  }

  private span(i: number, orient: number, m: Mat3, axis: 0 | 1 | 2): readonly [number, number] {
    const key = `${i},${orient},${axis}`;
    let s = this.spans.get(key);
    if (!s) {
      let lo = Infinity;
      let hi = -Infinity;
      for (const v of this.pieces[i].poly.vertices) {
        const t = m[3 * axis] * v[0] + m[3 * axis + 1] * v[1] + m[3 * axis + 2] * v[2];
        if (t < lo) lo = t;
        if (t > hi) hi = t;
      }
      this.spans.set(key, (s = [lo, hi]));
    }
    return s;
  }

  /** The convex parts that belong to `slice`: a piece turns with the layer its middle is in. */
  split(slice: SliceSpec, matrix: (i: number) => Mat3): { moving: number[]; still: number[] } {
    const moving: number[] = [];
    const still: number[] = [];
    this.units.forEach((u, k) => {
      const c = rotateVec3(matrix(u[0]), this.centroids[k])[slice.axis];
      const into = slice.lo < 0 && slice.hi > 0 ? c > slice.lo && c < slice.hi : slice.hi > 0 ? c > slice.lo : c < slice.hi;
      (into ? moving : still).push(...u);
    });
    return { moving, still };
  }

  /** Deepest contact over a turn of `degrees` (signed, about +axis), stopping early past the play. */
  sweep(slice: SliceSpec, degrees: number, orient: (i: number) => number, matrix: (i: number) => Mat3, full = false): { depth: number; pair: readonly number[]; moving: number[]; still: number[] } {
    const { moving, still } = this.split(slice, matrix);
    const ax = slice.axis;
    let depth = 0;
    let pair: readonly number[] = [];
    const n = Math.round(Math.abs(degrees) / this.stepDeg);
    const dir = Math.sign(degrees);
    for (const m of moving) {
      const a = this.span(m, orient(m), matrix(m), ax);
      for (const s of still) {
        const b = this.span(s, orient(s), matrix(s), ax);
        // Two bodies are never deeper in each other than they overlap along the turning axis.
        const reach = Math.min(a[1] - b[0], b[1] - a[0]);
        if (reach < (full ? 1e-3 : this.play)) continue;
        const key = `${full ? 'f' : ''}${m},${orient(m)},${s},${orient(s)},${ax},`;
        // The stop itself first: that is where most blocked turns end.
        for (let k = n; k >= 0; k--) {
          const at = key + dir * k;
          let got = this.depths.get(at);
          if (got === undefined) {
            const rot = axisTurnAngleMat3(ax, (dir * k * this.stepDeg * Math.PI) / 180);
            const [r, mm] = [rot, matrix(m)];
            const turned = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => r[3 * i] * mm[j] + r[3 * i + 1] * mm[3 + j] + r[3 * i + 2] * mm[6 + j])) as unknown as Mat3;
            got = overlapDepth(this.pieces[m], turned, this.pieces[s], matrix(s), full ? 0 : this.play);
            this.depths.set(at, got);
          }
          if (got > depth) {
            depth = got;
            pair = [m, s];
          }
          if (!full && depth > this.play) return { depth, pair, moving, still };
        }
      }
    }
    return { depth, pair, moving, still };
  }
}
