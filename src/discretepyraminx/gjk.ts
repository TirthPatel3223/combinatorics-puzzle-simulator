/**
 * Intersection test of two convex hulls given by their points (GJK, boolean form). Points are flat xyz arrays.
 * Touching counts as intersecting; callers shrink their solids a hair to leave room for resting contact.
 */

type V = [number, number, number];

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const neg = (a: V): V => [-a[0], -a[1], -a[2]];
/** (a x b) x a: perpendicular to a, towards b. */
const tripleToward = (a: V, b: V): V => cross(cross(a, b), a);
const tiny = (a: V) => dot(a, a) < 1e-24;

function support(pts: ArrayLike<number>, d: V): V {
  let best = -Infinity;
  let bi = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const s = pts[i] * d[0] + pts[i + 1] * d[1] + pts[i + 2] * d[2];
    if (s > best) {
      best = s;
      bi = i;
    }
  }
  return [pts[bi], pts[bi + 1], pts[bi + 2]];
}

function centroid(pts: ArrayLike<number>): V {
  const c: V = [0, 0, 0];
  const n = pts.length / 3;
  for (let i = 0; i < pts.length; i += 3) {
    c[0] += pts[i];
    c[1] += pts[i + 1];
    c[2] += pts[i + 2];
  }
  return [c[0] / n, c[1] / n, c[2] / n];
}

/** Do the convex hulls of `a` and `b` share a point? */
export function hullsIntersect(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  const sup = (d: V): V => sub(support(a, d), support(b, neg(d)));
  let d = sub(centroid(a), centroid(b));
  if (tiny(d)) return true;
  let s: V[] = [sup(d)];
  d = neg(s[0]);
  for (let iter = 0; iter < 96; iter++) {
    if (tiny(d)) return true;
    const p = sup(d);
    if (dot(p, d) < 0) return false;
    s = [...s, p];
    const r = evolve(s);
    if (r === true) return true;
    s = r.s;
    d = r.d;
  }
  return true;
}

/** One GJK step: the newest point is last. Returns true when the simplex holds the origin. */
function evolve(s: V[]): true | { s: V[]; d: V } {
  if (s.length === 2) return line(s[0], s[1]);
  if (s.length === 3) return triangle(s[0], s[1], s[2]);
  return tetra(s[0], s[1], s[2], s[3]);
}

function line(b: V, a: V): { s: V[]; d: V } {
  const ab = sub(b, a);
  const ao = neg(a);
  if (dot(ab, ao) > 0) return { s: [b, a], d: tripleToward(ab, ao) };
  return { s: [a], d: ao };
}

function triangle(c: V, b: V, a: V): { s: V[]; d: V } {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ao = neg(a);
  const abc = cross(ab, ac);
  if (dot(cross(abc, ac), ao) > 0) {
    if (dot(ac, ao) > 0) return { s: [c, a], d: tripleToward(ac, ao) };
    return line(b, a);
  }
  if (dot(cross(ab, abc), ao) > 0) return line(b, a);
  if (dot(abc, ao) > 0) return { s: [c, b, a], d: abc };
  return { s: [b, c, a], d: neg(abc) };
}

function tetra(d: V, c: V, b: V, a: V): true | { s: V[]; d: V } {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ad = sub(d, a);
  const ao = neg(a);
  if (dot(cross(ab, ac), ao) > 0) return triangle(c, b, a);
  if (dot(cross(ac, ad), ao) > 0) return triangle(d, c, a);
  if (dot(cross(ad, ab), ao) > 0) return triangle(b, d, a);
  return true;
}
