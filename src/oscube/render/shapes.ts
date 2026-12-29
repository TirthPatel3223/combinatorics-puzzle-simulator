/**
 * The solids of the OS Cube, worked out directly (no mesh booleans, so nothing to bake).
 *
 * Everything is made once for the corner at (+, +, +): it is the same seen along each of its three axes, so a rotation
 * carries it to the other seven places.
 */

import * as THREE from 'three';
import { SHAPE } from '../config';

export type P2 = readonly [number, number];
type V3 = [number, number, number];

const { outer, inner, edgeRadius: RO, cutBevel: B, innerRadius: RI, gap: G } = SHAPE;
/** Steps in a quarter circle. */
const K = 10;

/** Outline of a tile, its pocket or its sticker, counter-clockwise, in the quadrant x, y > 0 of a face. `inset` < 0 grows it. */
export function tileOutline(inset = 0): P2[] {
  const lo = inner + inset;
  const hi = 1 - outer - inset;
  const small = Math.max(0.004, SHAPE.tileRadius - inset);
  const large = Math.max(0.004, SHAPE.tileInnerRadius - inset);
  const out: P2[] = [];
  const corner = (x: number, y: number, sx: number, sy: number, r: number, from: number) => {
    for (let k = 0; k <= K; k++) {
      const a = from + (k / K) * (Math.PI / 2);
      out.push([x - sx * r + r * Math.cos(a), y - sy * r + r * Math.sin(a)]);
    }
  };
  corner(hi, hi, 1, 1, small, 0);
  corner(lo, hi, -1, 1, small, Math.PI / 2);
  corner(lo, lo, -1, -1, large, Math.PI);
  corner(hi, lo, 1, -1, small, (3 * Math.PI) / 2);
  return out;
}

/** Collects triangles with a normal at every corner, and turns each one to face the way its normals do. */
class Builder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];

  tri(p: readonly V3[], n: readonly V3[]): void {
    const [a, b, c] = p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(x[0], x[1], x[2]) < 1e-12) return;
    const side = [0, 1, 2].reduce((s, k) => s + x[k] * (n[0][k] + n[1][k] + n[2][k]), 0);
    for (const i of side >= 0 ? [0, 1, 2] : [0, 2, 1]) {
      this.pos.push(...p[i]);
      this.nor.push(...n[i]);
    }
  }

  quad(p: readonly [V3, V3, V3, V3], n: readonly [V3, V3, V3, V3]): void {
    this.tri([p[0], p[1], p[2]], [n[0], n[1], n[2]]);
    this.tri([p[0], p[2], p[3]], [n[0], n[2], n[3]]);
  }

  /** A flat polygon with holes. `at` puts its points in space. */
  flat(outline: readonly P2[], holes: readonly (readonly P2[])[], at: (p: P2) => V3, normal: V3): void {
    const v2 = (ps: readonly P2[]) => ps.map((p) => new THREE.Vector2(p[0], p[1]));
    const all = [outline, ...holes].flat();
    for (const f of THREE.ShapeUtils.triangulateShape(v2(outline), holes.map(v2))) {
      this.tri(f.map((i) => at(all[i])), [normal, normal, normal]);
    }
  }

  /** The strip between two rings of the same number of points. */
  ring(p: readonly V3[], np: readonly V3[], q: readonly V3[], nq: readonly V3[]): void {
    p.forEach((_, i) => {
      const j = (i + 1) % p.length;
      this.quad([p[i], p[j], q[j], q[i]], [np[i], np[j], nq[j], nq[i]]);
    });
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    return g;
  }
}

/** Outward normals in the plane, at the points of a counter-clockwise outline. */
function normalsOf(outline: readonly P2[]): P2[] {
  const n = outline.length;
  return outline.map((_, i) => {
    const a = outline[(i + n - 1) % n];
    const b = outline[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
}

interface Patch {
  /** Axis across which the corner differs from the other two (z if it does not). */
  readonly w: number;
  readonly p: V3[][];
  readonly n: V3[][];
}

/**
 * One rounded vertex of the corner piece. `s` says for each axis whether it is on the outside of the cube (+1) or at the
 * cut (-1). Three outsides or three cuts meet in a ball; otherwise the edge the two like sides share is rounded with their
 * radius and runs out into the third side over a small bevel. Rows go from the third side's normal down, columns round.
 */
function patch(s: V3): Patch {
  const same = s[0] === s[1] && s[1] === s[2];
  const w = same ? 2 : [0, 1, 2].find((a) => s[a] !== s[(a + 1) % 3] && s[a] !== s[(a + 2) % 3])!;
  const u = (w + 1) % 3;
  const v = (w + 2) % 3;
  const big = s[u] > 0 ? RO : RI;
  const small = same ? big : B;
  const base = (a: number, r: number) => (s[a] > 0 ? 1 - r : G + r);
  const p: V3[][] = [];
  const n: V3[][] = [];
  for (let i = 0; i <= K; i++) {
    const t = (i / K) * (Math.PI / 2);
    p.push([]);
    n.push([]);
    for (let j = 0; j <= K; j++) {
      const f = (j / K) * (Math.PI / 2);
      const reach = big - small + small * Math.sin(t);
      const at: V3 = [0, 0, 0];
      const nn: V3 = [0, 0, 0];
      at[u] = base(u, big) + s[u] * reach * Math.cos(f);
      at[v] = base(v, big) + s[v] * reach * Math.sin(f);
      at[w] = base(w, small) + s[w] * small * Math.cos(t);
      nn[u] = s[u] * Math.sin(t) * Math.cos(f);
      nn[v] = s[v] * Math.sin(t) * Math.sin(f);
      nn[w] = s[w] * Math.cos(t);
      p[i].push(at);
      n[i].push(nn);
    }
  }
  return { w, p, n };
}

/** The side of a patch whose normals have no part along axis `a`, from the next axis round to the one after. */
function side(c: Patch, a: number): { p: V3[]; n: V3[] } {
  const pick = (g: V3[][]) => {
    if (a === c.w) return g[K];
    if (a === (c.w + 1) % 3) return g.map((row) => row[K]).reverse();
    return g.map((row) => row[0]);
  };
  return { p: pick(c.p), n: pick(c.n) };
}

/** The plastic of the corner at (+, +, +), with a pocket in each of its three outer faces. */
export function cornerGeometry(): THREE.BufferGeometry {
  const b = new Builder();
  const patches = new Map<string, Patch>();
  const signs = [1, -1];
  for (const x of signs) for (const y of signs) for (const z of signs) patches.set([x, y, z].join(), patch([x, y, z]));

  for (const c of patches.values()) {
    for (let i = 0; i < K; i++) {
      for (let j = 0; j < K; j++) {
        b.quad([c.p[i][j], c.p[i + 1][j], c.p[i + 1][j + 1], c.p[i][j + 1]], [c.n[i][j], c.n[i + 1][j], c.n[i + 1][j + 1], c.n[i][j + 1]]);
      }
    }
  }

  for (let a = 0; a < 3; a++) {
    const e = (a + 1) % 3;
    const f = (a + 2) % 3;
    const at = (sa: number, se: number, sf: number): Patch => {
      const s: V3 = [0, 0, 0];
      s[a] = sa;
      s[e] = se;
      s[f] = sf;
      return patches.get(s.join())!;
    };
    // The four edges along this axis.
    for (const se of signs) {
      for (const sf of signs) {
        const p = side(at(1, se, sf), a);
        const q = side(at(-1, se, sf), a);
        for (let k = 0; k < K; k++) b.quad([p.p[k], p.p[k + 1], q.p[k + 1], q.p[k]], [p.n[k], p.n[k + 1], q.n[k + 1], q.n[k]]);
      }
    }
    // The outside (+) and the cut (-) across this axis.
    for (const sa of signs) {
      const outline: P2[] = [];
      for (const [se, sf, back] of [[1, 1, false], [-1, 1, true], [-1, -1, false], [1, -1, true]] as const) {
        const c = at(sa, se, sf);
        const arc = c.w === a ? c.p[0] : [side(c, e).p[K]];
        for (const p of back ? [...arc].reverse() : arc) {
          const q: P2 = [p[e], p[f]];
          const last = outline[outline.length - 1];
          if (!last || Math.hypot(last[0] - q[0], last[1] - q[1]) > 1e-9) outline.push(q);
        }
      }
      const height = sa > 0 ? 1 : G;
      const put = (h: number) => (p: P2): V3 => {
        const o: V3 = [0, 0, 0];
        o[a] = h;
        o[e] = p[0];
        o[f] = p[1];
        return o;
      };
      const normal: V3 = [0, 0, 0];
      normal[a] = sa;
      if (sa < 0) {
        b.flat(outline, [], put(height), normal);
        continue;
      }
      const hole = tileOutline(-SHAPE.clearance);
      b.flat(outline, [hole], put(1), normal);
      const floor = 1 - SHAPE.tileThickness - 0.003;
      const walls = normalsOf(hole).map((n) => put(0)([-n[0], -n[1]]));
      b.ring(hole.map(put(1)), walls, hole.map(put(floor)), walls);
      b.flat(hole, [], put(floor), normal);
    }
  }
  return b.build();
}

/** A tile in face coordinates (x, y in the face, z out, 0 on the face), lying flat. */
export function tileGeometry(): THREE.BufferGeometry {
  const b = new Builder();
  const bevel = SHAPE.tileBevel;
  const lift = (ps: readonly P2[], z: number) => ps.map((p): V3 => [p[0], p[1], z]);
  const wide = tileOutline(0);
  const flat = normalsOf(wide);
  const out = flat.map((n): V3 => [n[0], n[1], 0]);
  b.flat(wide, [], (p) => [p[0], p[1], -SHAPE.tileThickness], [0, 0, -1]);
  b.ring(lift(wide, -SHAPE.tileThickness), out, lift(wide, -bevel), out);
  const steps = 3;
  const row = (k: number) => {
    const t = (k / steps) * (Math.PI / 2);
    return {
      p: lift(tileOutline(bevel * (1 - Math.cos(t))), -bevel + bevel * Math.sin(t)),
      n: flat.map((n): V3 => [n[0] * Math.cos(t), n[1] * Math.cos(t), Math.sin(t)]),
    };
  };
  for (let k = 0; k < steps; k++) b.ring(row(k).p, row(k).n, row(k + 1).p, row(k + 1).n);
  b.flat(tileOutline(bevel), [], (p) => [p[0], p[1], 0], [0, 0, 1]);
  return b.build();
}

/** The sticker on a tile: the tile's outline with the same rim left on every side. */
export function stickerGeometry(): THREE.BufferGeometry {
  const b = new Builder();
  b.flat(tileOutline(SHAPE.stickerMargin), [], (p) => [p[0], p[1], SHAPE.stickerLift], [0, 0, 1]);
  return b.build();
}
