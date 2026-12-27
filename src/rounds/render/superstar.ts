/** The pieces of the Super Star: four-cornered splinters with a sticker on each of the two sides that show, and the ball inside. */
import { type Vec3, cross, distance, dot, normalize, scale, sub } from '../../puzzle/vec';
import { SHARDS, STARS, type Shard, meet3, pit } from '../puzzles/superstar';
import { type BuiltPart, MeshBuilder } from './mesh';

/** Edges cut off, space between pieces, the black border of a sticker and how far it is raised. */
const BEVEL = 0.007;
const GAP = 0.002;
const BORDER = 0.026;
const STICKER = 0.004;
/** The corner of a sticker down in the pit is rounder than the others. */
const PIT = 0.03;
const SHARP = 0.014;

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
  const [a, b, y, z] = [...ends, ...sides].map((i) => STARS[i]);
  // Number k is off face k: the undersides 0 and 1, and the faces 2 and 3 that show towards the stars at the sides.
  const at4 = [a.tip, b.tip, pit([a, b, z]), pit([a, b, y])];
  const planes = [0, 1, 2, 3].map((k): Plane => {
    const [p, q, r] = at4.filter((_, i) => i !== k);
    const n = normalize(cross(sub(q, p), sub(r, p)));
    const out = dot(n, sub(at4[k], p)) > 0 ? scale(n, -1) : n;
    return [out, dot(out, p) - (k < 2 ? GAP : 0)];
  });
  const corners = [0, 1, 2, 3].map((skip) => meet3(planes.filter((_, k) => k !== skip)));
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

/** What does not move: a football whose corners are the bottoms of the pits. */
function core(): BuiltPart {
  const out = new MeshBuilder();
  for (const s of STARS) {
    const near = STARS.filter((o) => o !== s && distance(o.dir, s.dir) < 0.75 && !(o.n === 5 && s.n === 5));
    const u = normalize(cross(s.dir, near[0].dir));
    const v = cross(s.dir, u);
    const angle = (p: Vec3) => Math.atan2(dot(p, v), dot(p, u));
    const round = [...near].sort((p, q) => angle(p.dir) - angle(q.dir));
    const at = round.map((p, i) => scale(pit([s, p, round[(i + 1) % round.length]]), 1 - GAP));
    out.skin([at, [scale(at.reduce((m, p) => add(m, p, 1), [0, 0, 0] as Vec3), 1 / at.length)]], -1);
  }
  return out.done();
}

export const buildSuperStar = (): BuiltPart[] => [...SHARDS.map(shard), core()];
