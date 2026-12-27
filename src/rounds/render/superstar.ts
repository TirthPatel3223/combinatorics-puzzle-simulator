/** The pieces of the Super Star: four-cornered splinters with a sticker on each of the two sides that show, and the ball inside. */
import { type Vec3, cross, distance, dot, normalize, scale, sub } from '../../puzzle/vec';
import { SHARDS, STARS, type Shard, meet3 } from '../puzzles/superstar';
import { type BuiltPart, MeshBuilder } from './mesh';

/** Edges cut off, space between pieces, the black border of a sticker and how far it is raised. */
const BEVEL = 0.007;
const GAP = 0.002;
const BORDER = 0.017;
const STICKER = 0.004;
/** The corner of a sticker down in the pit is rounder than the others. */
const PIT = 0.024;
const SHARP = 0.006;

type Plane = readonly [n: Vec3, d: number];
const add = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];

/** Points on a plane, moved inwards by `by` from the edges, each corner rounded with its own radius. */
function sticker(corners: readonly Vec3[], normal: Vec3, by: number, radii: readonly number[], lift: number): Vec3[] {
  const n = corners.length;
  return corners.flatMap((p, i) => {
    const [a, b] = [normalize(sub(corners[(i + n - 1) % n], p)), normalize(sub(corners[(i + 1) % n], p))];
    const half = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / 2;
    const in_ = normalize([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
    const r = radii[i];
    const c = add(add(p, in_, (by + r) / Math.sin(half)), normal, lift);
    // From square to one edge to square to the other.
    const span = Math.PI / 2 - half;
    const side = normalize(sub(a, scale(in_, dot(a, in_))));
    return Array.from({ length: 9 }, (_, k): Vec3 => {
      const t = span * (1 - k / 4);
      return add(add(c, in_, -r * Math.cos(t)), side, r * Math.sin(t));
    });
  });
}

function shard({ ends, sides }: Shard): BuiltPart {
  const out = new MeshBuilder();
  const [a, b] = ends.map((i) => STARS[i]);
  const [y, z] = sides.map((i) => STARS[i]);
  // The planes point out of the piece: below by the ends' planes, above by those of the stars at its sides.
  const planes: Plane[] = [[scale(a.dir, -1), -a.plane - GAP], [scale(b.dir, -1), -b.plane - GAP], [y.dir, y.plane], [z.dir, z.plane]];
  const corner = (skip: number) => meet3(planes.filter((_, k) => k !== skip));
  // Every corner lies on three of the planes: number k is off plane k.
  const corners = [0, 1, 2, 3].map(corner);
  const middle = scale(corners.reduce((s, c) => add(s, c, 1), [0, 0, 0] as Vec3), 0.25);
  const face = (f: number) => [0, 1, 2, 3].filter((k) => k !== f);
  const inner = new Map<string, Vec3>();
  for (let f = 0; f < 4; f++) {
    let own = face(f);
    const n = planes[f][0];
    const [p, q, r] = own.map((k) => corners[k]);
    if (dot(cross(sub(q, p), sub(r, p)), n) < 0) own = [own[0], own[2], own[1]];
    const at = own.map((k) => corners[k]);
    at.forEach((c, i) => {
      const [u, v] = [normalize(sub(at[(i + 2) % 3], c)), normalize(sub(at[(i + 1) % 3], c))];
      const s = Math.sin(Math.acos(dot(u, v)));
      inner.set(`${f},${own[i]}`, add(add(c, u, BEVEL / s), v, BEVEL / s));
    });
    out.add(own.map((k) => inner.get(`${f},${k}`)!), [0, 1, 2], -1);
    if (f < 2) continue;
    // The pit's corner is the one on both of the lower planes: neither 0 nor 1 is missing there.
    const radii = own.map((k) => (k < 2 ? SHARP : PIT));
    const line = sticker(at, n, BORDER, radii, 0.0002);
    const top = sticker(at, n, BORDER, radii, STICKER * 0.6);
    const rim = sticker(at, n, BORDER + STICKER * 0.8, radii, STICKER);
    const m = add(scale(rim.reduce((s, c) => add(s, c, 1), [0, 0, 0] as Vec3), 1 / rim.length), n, 0);
    out.skin([line, top, rim, [m]], sides[f - 2]);
  }
  // Bevels along the edges and at the corners, each turned to face away from the middle.
  const facet = (points: Vec3[], triangles: number[]) => {
    const n = cross(sub(points[1], points[0]), sub(points[2], points[0]));
    out.add(points, triangles, -1, dot(n, sub(points[0], middle)) < 0);
  };
  for (let f = 0; f < 4; f++) for (let g = f + 1; g < 4; g++) {
    const [c, d] = [0, 1, 2, 3].filter((k) => k !== f && k !== g);
    facet([inner.get(`${f},${c}`)!, inner.get(`${f},${d}`)!, inner.get(`${g},${d}`)!, inner.get(`${g},${c}`)!], [0, 1, 2, 0, 2, 3]);
  }
  for (let c = 0; c < 4; c++) facet(face(c).map((f) => inner.get(`${f},${c}`)!), [0, 1, 2]);
  return out.done();
}

/** What does not move: all that lies under every plane, a football. */
function core(): BuiltPart {
  const out = new MeshBuilder();
  const planes = STARS.map((s): Plane => [s.dir, s.plane - GAP]);
  planes.forEach(([n, d], i) => {
    // Corners on this plane: where it meets two others and is under all the rest.
    const at: Vec3[] = [];
    planes.forEach((p, j) => planes.forEach((q, k) => {
      if (j >= k || j === i || k === i) return;
      if (dot(p[0], n) < 0.5 || dot(q[0], n) < 0.5 || dot(p[0], q[0]) < 0.5) return;
      const c = meet3([[n, d], p, q]);
      if (planes.every(([m, e]) => dot(m, c) < e + 1e-6) && at.every((o) => distance(o, c) > 1e-5)) at.push(c);
    }));
    const m = scale(n, d);
    const u = normalize(sub(at[0], m));
    const v = cross(n, u);
    at.sort((p, q) => Math.atan2(dot(sub(p, m), v), dot(sub(p, m), u)) - Math.atan2(dot(sub(q, m), v), dot(sub(q, m), u)));
    out.skin([at, [m]], -1);
  });
  return out.done();
}

export const buildSuperStar = (): BuiltPart[] => [...SHARDS.map(shard), core()];
