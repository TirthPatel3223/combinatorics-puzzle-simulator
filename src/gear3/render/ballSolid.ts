import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { ShapeUtils, Vector2 } from 'three';
import { type Mat3, type Vec3, add, cross, dot, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import type { DirLoop } from './ballSketch';

/**
 * Meshes for the Gear Ball, built directly from smooth outlines: no boolean ever touches a visible surface, so there
 * are no slivers, no faceted seams and every normal is exact.
 *
 *  - `radialPrism`: everything inside an outline of directions, between two spheres, with a true rounded top edge.
 *  - `ridgeBar`: a bar with a rounded back running along a great circle, square-cut at its end.
 *  - `ball`: a sphere.
 *
 * Every mesh is closed and outward-oriented, so `toManifold` turns it into a solid for the overlap tests.
 */

export class Builder {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly idx: number[] = [];

  vertex(p: Vec3, n: Vec3): number {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    return this.pos.length / 3 - 1;
  }

  /** Quads between two closed rings of equal length (`upper` lies further along the outward-facing strip). */
  strip(lower: readonly number[], upper: readonly number[], closed = true): void {
    const n = lower.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n;
      this.idx.push(lower[i], lower[j], upper[j], lower[i], upper[j], upper[i]);
    }
  }

  data(): BodyData {
    return { positions: new Float32Array(this.pos), normals: new Float32Array(this.nor), indices: new Uint32Array(this.idx) };
  }
}

export interface PrismSpec {
  /** Radii of the bottom and top spheres. */
  readonly r0: number;
  readonly r1: number;
  /** Radius of the rounded top edge. */
  readonly round: number;
}

/**
 * How far the rounding may reach in at every outline point: `round`, less where a convex corner is tighter than that,
 * blended along the outline so the highlight along the edge stays smooth.
 */
export function insets({ dirs, convexRadius }: DirLoop, r: number, round: number): number[] {
  const n = dirs.length;
  const cap = convexRadius.map((c) => Math.min(round, 0.8 * c * r));
  const at: number[] = [0];
  for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(...sub(dirs[i % n], dirs[i - 1])) * r);
  const total = at[n];
  const limit = cap.map((_, i) => {
    let m = round;
    for (let j = 0; j < n; j++) {
      const d = Math.abs(at[i] - at[j]);
      m = Math.min(m, cap[j] + 0.5 * Math.min(d, total - d));
    }
    return m;
  });
  return limit;
}

/** Outward tangents (pointing out of the loop, along the sphere) of a counter-clockwise loop. */
export function outwards(dirs: readonly Vec3[]): Vec3[] {
  const n = dirs.length;
  return dirs.map((d, i) => {
    // Average of the two edge normals weighted by the opposite edge length: exact for unevenly sampled arcs.
    const a = sub(d, dirs[(i + n - 1) % n]);
    const b = sub(dirs[(i + 1) % n], d);
    const la = Math.hypot(...a);
    const lb = Math.hypot(...b);
    const t = add(scale(a, lb / la), scale(b, la / lb));
    return normalize(cross(t, d));
  });
}

/** Lawson flips: turn a triangulation into the constrained Delaunay one, so there are no needless slivers. */
function delaunay(tris: number[][], flat: readonly Vector2[]): void {
  const area = (a: Vector2, b: Vector2, c: Vector2): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const key = (a: number, b: number): number => a * 1e6 + b;
  const owner = new Map<number, number>();
  const own = (t: number): void => tris[t].forEach((a, i) => owner.set(key(a, tris[t][(i + 1) % 3]), t));
  tris.forEach((_, t) => own(t));
  const queue = tris.flatMap((t) => t.map((a, i): [number, number] => [a, t[(i + 1) % 3]]));
  for (let guard = tris.length * 60; queue.length > 0 && guard > 0; guard--) {
    const [a, b] = queue.pop()!;
    const t = owner.get(key(a, b));
    const u = owner.get(key(b, a));
    if (t === undefined || u === undefined) continue;
    const c = tris[t].find((v) => v !== a && v !== b)!;
    const d = tris[u].find((v) => v !== a && v !== b)!;
    const [A, B, C, D] = [flat[a], flat[b], flat[c], flat[d]];
    if (area(D, B, C) <= 1e-12 || area(D, C, A) <= 1e-12) continue;
    // In-circle test: is d inside the circle through a, b, c?
    const [ax, ay, bx, by, cx, cy] = [A.x - D.x, A.y - D.y, B.x - D.x, B.y - D.y, C.x - D.x, C.y - D.y];
    const inside =
      (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
    if (inside <= 1e-14) continue;
    owner.delete(key(a, b));
    owner.delete(key(b, a));
    tris[t] = [d, b, c];
    tris[u] = [d, c, a];
    own(t);
    own(u);
    queue.push([d, b], [b, c], [c, a], [a, d]);
  }
}

/** Triangulate the inside of a loop of directions, refined so that the triangles follow the sphere. */
export function capTriangles(ring: readonly Vec3[], maxEdge: number): { extra: Vec3[]; tris: number[][] } {
  // Seen straight down (orthographically) the great circles of straight edges bow a little, so the ear clipper keeps
  // every point along them; the small tilt makes that true for edges that point at the middle as well.
  const n = normalize(add(normalize(ring.reduce<Vec3>((s, d) => add(s, d), [0, 0, 0])), [0.021, 0.013, -0.017]));
  const ex = normalize(cross(Math.abs(n[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], n));
  const ey = cross(n, ex);
  const project = (d: Vec3): Vector2 => new Vector2(dot(d, ex), dot(d, ey));
  const flat = ring.map(project);
  let tris = ShapeUtils.triangulateShape(flat, []);
  if (tris.length !== ring.length - 2) throw new Error('outline does not triangulate');
  delaunay(tris, flat);
  const pts: Vec3[] = [...ring];
  const long = (a: number, b: number): boolean => Math.hypot(...sub(pts[a], pts[b])) > maxEdge;
  const rim = (a: number, b: number): boolean => a < ring.length && b < ring.length && [1, ring.length - 1].includes(Math.abs(a - b));
  for (let pass = 0; pass < 6; pass++) {
    const mids = new Map<number, number>();
    const mid = (a: number, b: number): number => {
      if (rim(a, b) || !long(a, b)) return -1;
      const key = Math.min(a, b) * 1e6 + Math.max(a, b);
      let m = mids.get(key);
      if (m === undefined) {
        m = pts.push(normalize(add(pts[a], pts[b]))) - 1;
        flat.push(project(pts[m]));
        mids.set(key, m);
      }
      return m;
    };
    const next: number[][] = [];
    for (const [a, b, c] of tris) {
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      const k = (ab >= 0 ? 1 : 0) + (bc >= 0 ? 1 : 0) + (ca >= 0 ? 1 : 0);
      if (k === 0) next.push([a, b, c]);
      else if (k === 3) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else {
        // Rotate the triangle so that its first edge is split and, with two splits, its last one is not.
        let [p, q, s, pq, qs] = [a, b, c, ab, bc];
        if (k === 1 ? bc >= 0 : bc >= 0 && ca >= 0) [p, q, s, pq, qs] = [b, c, a, bc, ca];
        else if (k === 1 ? ca >= 0 : ca >= 0 && ab >= 0) [p, q, s, pq, qs] = [c, a, b, ca, ab];
        if (k === 1) next.push([p, pq, s], [pq, q, s]);
        else next.push([p, pq, s], [pq, qs, s], [pq, q, qs]);
      }
    }
    tris = next;
    if (mids.size === 0) break;
    delaunay(tris, flat);
  }
  return { extra: pts.slice(ring.length), tris };
}

export function radialPrism(loop: DirLoop, spec: PrismSpec): BodyData {
  const { r0, r1, round } = spec;
  const { dirs } = loop;
  const b = new Builder();
  const out = outwards(dirs);
  const inset = insets(loop, r1, round);
  const wall = (r: number): number[] => dirs.map((d, i) => b.vertex(scale(d, r), out[i]));
  let prev = wall(r0);
  const shoulder = wall(r1 - round);
  b.strip(prev, shoulder);
  prev = shoulder;
  const steps = 6;
  let top: Vec3[] = dirs as Vec3[];
  for (let k = 1; k <= steps; k++) {
    // Equal steps of the normal from sideways to up, so the edge shades evenly even where the rounding is squeezed.
    const lift = (k / steps) * (Math.PI / 2);
    const [side, up] = k === steps ? [0, 1] : [Math.cos(lift), Math.sin(lift)];
    const ids: number[] = [];
    top = dirs.map((d, i) => {
      const w = inset[i];
      const l = Math.hypot(w * side, round * up);
      const h = r1 - round + (round * round * up) / l;
      const dir = normalize(sub(d, scale(out[i], (w - (w * w * side) / l) / h)));
      ids.push(b.vertex(scale(dir, h), k === steps ? dir : normalize(add(scale(out[i], side), scale(d, up)))));
      return dir;
    });
    b.strip(prev, ids);
    prev = ids;
  }
  const cap = capTriangles(top, 0.07);
  const ids = [...prev, ...cap.extra.map((d) => b.vertex(scale(d, r1), d))];
  for (const [p, q, s] of cap.tris) b.idx.push(ids[p], ids[q], ids[s]);

  const floor = capTriangles(dirs, 0.16);
  const low = [...dirs, ...floor.extra].map((d) => b.vertex(scale(d, r0), scale(d, -1)));
  for (const [p, q, s] of floor.tris) b.idx.push(low[p], low[s], low[q]);
  return b.data();
}

export interface BarSpec {
  /** Direction at angle 0 and the (perpendicular) direction the bar runs in. */
  readonly from: Vec3;
  readonly along: Vec3;
  /** Angles along the bar with its half-width (tangent of the angle) and the radius of its back there. */
  readonly stations: readonly { readonly at: number; readonly half: number; readonly top: number }[];
  /** Radius of the underside (buried in the piece). */
  readonly bottom: number;
  /** Height of the rounded back. */
  readonly crown: number;
  /** Rounding of the edge around the square-cut end. */
  readonly round: number;
}

/** A bar with a rounded back along a great circle: tapered, buried at its start, cut square with a softened edge at its end. */
export function ridgeBar(spec: BarSpec): BodyData {
  const { from, along, stations, bottom, crown, round } = spec;
  const side = cross(from, along);
  const b = new Builder();
  const N = 28;
  const first = stations[0].at;
  const last = stations[stations.length - 1].at;
  const lerp = (s: number, key: 'half' | 'top'): number => {
    let i = 0;
    while (i < stations.length - 2 && s > stations[i + 1].at) i++;
    const p = stations[i];
    const q = stations[i + 1];
    const t = Math.min(Math.max((s - p.at) / (q.at - p.at), 0), 1);
    return p[key] + (q[key] - p[key]) * t;
  };
  /** Cross-section (sideways tangent, radius) and its outward normal, from the right foot over the back to the left foot. */
  const section = (s: number, inset: number): { p: Vec3; n: Vec3 }[] => {
    const half = lerp(s, 'half');
    const top = lerp(s, 'top');
    const slopeW = ((lerp(s + 1e-3, 'half') - lerp(s - 1e-3, 'half')) / 2e-3) * top;
    const slopeT = (lerp(s + 1e-3, 'top') - lerp(s - 1e-3, 'top')) / 2e-3;
    const ray = add(scale(from, Math.cos(s)), scale(along, Math.sin(s)));
    const ahead = add(scale(from, -Math.sin(s)), scale(along, Math.cos(s)));
    const pts: { p: Vec3; n: Vec3 }[] = [];
    for (let i = 0; i <= N + 2; i++) {
      const a = i === 0 ? 0 : i === N + 2 ? Math.PI : ((i - 1) / N) * Math.PI;
      const foot = i === 0 || i === N + 2;
      const c = Math.cos(a);
      const e = Math.sin(a);
      // Slightly squarer than an ellipse: the real bars have flat flanks and a gently rounded back.
      const px = Math.sign(c) * Math.abs(c) ** 0.8;
      const py = e ** 0.8;
      const w = half * top;
      let nx = foot ? Math.sign(c) : Math.sign(c) * Math.abs(c) ** 1.2 * crown;
      let ny = foot ? 0 : e ** 1.2 * w;
      const l = Math.hypot(nx, ny);
      nx /= l;
      ny /= l;
      const x = px * w - nx * inset;
      const h = (foot ? bottom : top - crown + crown * py) - ny * inset;
      const p = scale(normalize(add(ray, scale(side, x / top))), h);
      const lean = (nx * Math.sign(px || 1) * Math.abs(px) * slopeW + ny * slopeT) / top;
      const n = normalize(add(add(scale(side, nx), scale(ray, ny)), scale(ahead, -lean)));
      pts.push({ p, n });
    }
    return pts;
  };
  const rings: number[][] = [];
  const angles: { s: number; inset: number; turn: number }[] = [];
  const body = last - round / 1.25;
  const M = 10;
  for (let i = 0; i <= M; i++) angles.push({ s: first + ((body - first) * i) / M, inset: 0, turn: 0 });
  for (let k = 1; k <= 4; k++) {
    const t = (k / 4) * (Math.PI / 2);
    angles.push({ s: body + (Math.sin(t) * round) / 1.25, inset: round * (1 - Math.cos(t)), turn: t });
  }
  let end: Vec3[] = [];
  let start: Vec3[] = [];
  for (const [i, { s, inset, turn }] of angles.entries()) {
    const ahead = add(scale(from, -Math.sin(s)), scale(along, Math.cos(s)));
    const pts = section(s, inset);
    rings.push(pts.map(({ p, n }) => b.vertex(p, normalize(add(scale(n, Math.cos(turn)), scale(ahead, Math.sin(turn)))))));
    if (i === 0) start = pts.map((q) => q.p);
    end = pts.map((q) => q.p);
  }
  for (let i = 0; i + 1 < rings.length; i++) b.strip(rings[i], rings[i + 1], false);
  const flat = (loop: readonly Vec3[], n: Vec3, flip: boolean): void => {
    const ids = loop.map((p) => b.vertex(p, n));
    for (let i = 1; i + 1 < ids.length; i++) b.idx.push(ids[0], ids[flip ? i + 1 : i], ids[flip ? i : i + 1]);
  };
  const ahead = add(scale(from, -Math.sin(last)), scale(along, Math.cos(last)));
  const back = scale(add(scale(from, -Math.sin(first)), scale(along, Math.cos(first))), -1);
  flat(end, ahead, false);
  flat(start, back, true);
  // Underside.
  const down = scale(add(scale(from, Math.cos((first + last) / 2)), scale(along, Math.sin((first + last) / 2))), -1);
  const at = (id: number): Vec3 => [b.pos[3 * id], b.pos[3 * id + 1], b.pos[3 * id + 2]];
  const right = rings.map((r) => b.vertex(at(r[0]), down));
  const left = rings.map((r) => b.vertex(at(r[r.length - 1]), down));
  b.strip(right, left, false);
  return b.data();
}

export function ball(centre: Vec3, r: number, segments = 48): BodyData {
  const b = new Builder();
  const rows = segments / 2;
  const north = b.vertex([centre[0], centre[1] + r, centre[2]], [0, 1, 0]);
  const south = b.vertex([centre[0], centre[1] - r, centre[2]], [0, -1, 0]);
  const rings: number[][] = [];
  for (let i = 1; i < rows; i++) {
    const a = (i / rows) * Math.PI;
    rings.push(
      Array.from({ length: segments }, (_, j) => {
        const t = (j / segments) * 2 * Math.PI;
        const n: Vec3 = [Math.sin(a) * Math.sin(t), Math.cos(a), Math.sin(a) * Math.cos(t)];
        return b.vertex(add(centre, scale(n, r)), n);
      }),
    );
  }
  for (let j = 0; j < segments; j++) {
    const k = (j + 1) % segments;
    b.idx.push(north, rings[0][j], rings[0][k], south, rings[rows - 2][k], rings[rows - 2][j]);
  }
  for (let i = 0; i + 1 < rings.length; i++) b.strip(rings[i + 1], rings[i]);
  return b.data();
}

/** Signed volume of a closed mesh. */
export function meshVolume({ positions: p, indices: x }: { positions: Float32Array; indices: Uint32Array }): number {
  let v = 0;
  for (let t = 0; t < x.length; t += 3) {
    const [a, b, c] = [x[t] * 3, x[t + 1] * 3, x[t + 2] * 3];
    v +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) +
      p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v / 6;
}

export function mergeMeshes(list: readonly BodyData[]): BodyData {
  const size = list.reduce((s, m) => s + m.positions.length, 0);
  const positions = new Float32Array(size);
  const normals = new Float32Array(size);
  const indices = new Uint32Array(list.reduce((s, m) => s + m.indices.length, 0));
  let v = 0;
  let k = 0;
  for (const m of list) {
    positions.set(m.positions, v);
    normals.set(m.normals, v);
    for (const i of m.indices) indices[k++] = i + v / 3;
    v += m.positions.length;
  }
  return { positions, normals, indices };
}

/** The mesh turned by a rotation matrix. */
export function rotateMesh(m: BodyData, r: Mat3): BodyData {
  const turn = (a: Float32Array): Float32Array => {
    const out = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) out.set(mat3Vec(r, [a[i], a[i + 1], a[i + 2]]), i);
    return out;
  };
  return { positions: turn(m.positions), normals: turn(m.normals), indices: m.indices };
}

/** The exact solid of a closed mesh (vertices at the same place are welded). */
export function toManifold(wasm: ManifoldToplevel, m: BodyData): Manifold {
  const ids = new Map<string, number>();
  const verts: number[] = [];
  const weld = new Uint32Array(m.positions.length / 3);
  for (let i = 0; i < weld.length; i++) {
    const p = [m.positions[3 * i], m.positions[3 * i + 1], m.positions[3 * i + 2]];
    const key = p.map((x) => Math.round(x * 1e5)).join();
    let id = ids.get(key);
    if (id === undefined) {
      id = verts.push(...p) / 3 - 1;
      ids.set(key, id);
    }
    weld[i] = id;
  }
  const tris: number[] = [];
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [weld[m.indices[t]], weld[m.indices[t + 1]], weld[m.indices[t + 2]]];
    if (a !== b && b !== c && c !== a) tris.push(a, b, c);
  }
  return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) }));
}
