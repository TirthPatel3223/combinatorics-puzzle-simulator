/**
 * Collisions while turning: can a move sweep its pieces through its whole angle without one piece passing through
 * another? The real puzzle's blades are solid, so a bar whose blade would cut into another bar is stuck.
 *
 * Every piece is a few convex solids (a blade, two wings; a cap post), tested with GJK. A turn is cut into short
 * steps and each step's swept solid is approximated by the hull of the solid at both ends of the step.
 *
 * All 12 half edges have the same shape in their slot's frame (the tetrahedron's rotations carry any half to any
 * other), so a collision depends only on the slots involved: results are cached by slot, so after a few turns
 * every check is a table lookup.
 */
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Mat3, type Vec3, add, axisAngleMat3, dot, mat3Transpose, mat3Vec, scale, sub } from '../puzzle/vec';
import { BALL_R, LOOK, WING_DEPTH } from './config';
import {
  CELL_HOME,
  FACE_NORMAL,
  HALVES,
  WINGS,
  type Slot,
  TIPS,
  bladePlanes,
  capOutline,
  cellMatrix,
  halfShape,
  slotFrame,
  slotKey,
  wingClipPlane,
  wingOutline,
} from './geometry';
import { hullsIntersect } from './gjk';

/** Resting pieces may touch at their hairline gaps: every solid is shrunk by this much before testing. */
const CLEARANCE = 0.004;
/** Steps per 45 degrees of a turn. */
const STEPS = 9;

interface Hull {
  /** Flat xyz points. */
  readonly pts: Float64Array;
  readonly c: Vec3;
  readonly r: number;
  /** A thin, springy piece (a wing or a cap's coloured slab): it may slip past another during a core turn. */
  readonly wing: boolean;
}

function makeHull(points: readonly Vec3[], shrink = CLEARANCE, wing = false): Hull {
  const c = scale(points.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]] as Vec3, [0, 0, 0] as Vec3), 1 / points.length);
  const pts = new Float64Array(points.length * 3);
  let r = 0;
  points.forEach((p, i) => {
    const v = sub(p, c);
    const l = Math.hypot(v[0], v[1], v[2]);
    const k = l > shrink ? (l - shrink) / l : 0;
    pts[3 * i] = c[0] + v[0] * k;
    pts[3 * i + 1] = c[1] + v[1] * k;
    pts[3 * i + 2] = c[2] + v[2] * k;
    r = Math.max(r, l * k);
  });
  return { pts, c, r, wing };
}

function transformHull(h: Hull, m: Mat3): Hull {
  const pts = new Float64Array(h.pts.length);
  for (let i = 0; i < h.pts.length; i += 3) {
    const x = h.pts[i];
    const y = h.pts[i + 1];
    const z = h.pts[i + 2];
    pts[i] = m[0] * x + m[1] * y + m[2] * z;
    pts[i + 1] = m[3] * x + m[4] * y + m[5] * z;
    pts[i + 2] = m[6] * x + m[7] * y + m[8] * z;
  }
  return { pts, c: mat3Vec(m, h.c), r: h.r, wing: h.wing };
}

/** Prism points: a planar outline and the same outline pushed `depth` along -n. */
const prismPoints = (outline: readonly Vec3[], n: Vec3, depth: number): Vec3[] => [
  ...outline,
  ...outline.map((p) => sub(p, scale(n, depth))),
];

/** The solids of a half edge in its home slot, as convex point sets (world coordinates). */
export function halfHullPoints(id: number): Vec3[][] {
  const poly = polyhedronFromPlanes(bladePlanes(id, LOOK.gapHair / 2));
  if (!poly) throw new Error('blade collapsed');
  const s = halfShape(id);
  return [poly.vertices.slice(), ...s.wings.map((w, i) => clippedPrismPoints(wingOutline(w), w.normal, WING_DEPTH, wingClipPlane(id, i as 0 | 1)))];
}

/** Corner points of the prism (outline pushed `depth` along -n) cut by the half-space pl.n . p <= pl.d. */
function clippedPrismPoints(outline: readonly Vec3[], n: Vec3, depth: number, pl: { n: Vec3; d: number }): Vec3[] {
  const top = outline;
  const bottom = outline.map((p) => sub(p, scale(n, depth)) as Vec3);
  const f = (p: Vec3) => dot(pl.n, p) - pl.d;
  const out: Vec3[] = [];
  const edge = (a: Vec3, b: Vec3) => {
    const fa = f(a);
    const fb = f(b);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) out.push(add(a, scale(sub(b, a), fa / (fa - fb))) as Vec3);
  };
  const N = top.length;
  for (let i = 0; i < N; i++) {
    if (f(top[i]) <= 0) out.push(top[i]);
    if (f(bottom[i]) <= 0) out.push(bottom[i]);
    edge(top[i], top[(i + 1) % N]);
    edge(bottom[i], bottom[(i + 1) % N]);
    edge(top[i], bottom[i]);
  }
  return out;
}

/**
 * The cap of cap cell `cell` (0-3) in its home octant, as render/meshes.ts draws it: a coloured slab as thick as a
 * wing, on a narrower dark stem (0.7 of the outline) that roots in the ball.
 */
export function postHullPoints(cell: number): Vec3[][] {
  const tip = TIPS[cell];
  const n = FACE_NORMAL[tip];
  const outline = capOutline(tip);
  const centre = scale(outline.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]] as Vec3, [0, 0, 0] as Vec3), 1 / outline.length);
  const stemTop = outline.map((p) => sub(add(centre, scale(sub(p, centre), 0.7)), scale(n, WING_DEPTH)) as Vec3);
  return [prismPoints(outline, n, WING_DEPTH), prismPoints(stemTop, n, 1 / Math.sqrt(3) - WING_DEPTH - 0.8 * BALL_R)];
}

/** Half 0's solids in its slot frame: the shape every half has in its own slot. */
const HALF_LOCAL: readonly Hull[] = (() => {
  const toLocal = mat3Transpose(slotFrame(HALVES[0].home));
  return halfHullPoints(0).map((pts, i) => makeHull(pts.map((p) => mat3Vec(toLocal, p)), CLEARANCE, i > 0));
})();

const POST_HOME: readonly Hull[] = postHullPoints(0).map((pts, i) => makeHull(pts, CLEARANCE, i === 0));

const halfAt = new Map<number, readonly Hull[]>();
/** The solids of any half edge sitting in `slot`. */
function halfHulls(slot: Slot): readonly Hull[] {
  const k = slotKey(slot);
  let h = halfAt.get(k);
  if (!h) {
    const f = slotFrame(slot);
    h = HALF_LOCAL.map((x) => transformHull(x, f));
    halfAt.set(k, h);
  }
  return h;
}

const postAt = new Map<number, readonly Hull[]>();
/** The cap and stem of a cap cell in `octant` (symmetric about its diagonal, so only the octant matters). */
function postHulls(octant: number): readonly Hull[] {
  let h = postAt.get(octant);
  if (!h) {
    const home = CELL_HOME.indexOf(0);
    const m = cellMatrix(home, octant);
    h = POST_HOME.map((x) => transformHull(x, m));
    postAt.set(octant, h);
  }
  return h;
}

/**
 * A piece for the sweep: a blade in a slot, a wing in a slot (beside the blade of that slot, on side `hand`), a cap
 * post in an octant, or a whole standard half edge (blade and both its wings, used by the bar planner).
 */
export type Body =
  | { readonly kind: 'half'; readonly slot: Slot }
  | { readonly kind: 'blade'; readonly slot: Slot }
  | { readonly kind: 'wing'; readonly slot: Slot; readonly hand: 1 | -1 }
  | { readonly kind: 'post'; readonly octant: number };

/** Index into a half's hulls (blade, wing, wing) of half 0's wing on side `hand`. */
const wingIndex = (hand: 1 | -1) => (WINGS[0].hand === hand ? 1 : 2);

const bodyKey = (b: Body) =>
  b.kind === 'post' ? `p${b.octant}` : b.kind === 'wing' ? `w${slotKey(b.slot)}${b.hand > 0 ? '+' : '-'}` : `${b.kind[0]}${slotKey(b.slot)}`;
const bodyHulls = (b: Body): readonly Hull[] => {
  if (b.kind === 'post') return postHulls(b.octant);
  const h = halfHulls(b.slot);
  if (b.kind === 'half') return h;
  if (b.kind === 'blade') return [h[0]];
  return [h[wingIndex(b.hand)]];
};

/** World points of a blade (by half id) and of a wing (by wing id), in the solved pose. */
export const bladeHullPoints = (id: number): Vec3[] => halfHullPoints(id)[0];
export const wingHullPoints = (id: number): Vec3[] => halfHullPoints(WINGS[id].half)[1 + WINGS[id].index];

/** The 6 turning axes: +x, -x, +y, -y, +z, -z (same order as the cube faces). */
const AXIS: readonly Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** Per axis: the rotations at every step of a full turn (8 segments of 45 degrees). */
const stepMats: Mat3[][] = AXIS.map((a) => Array.from({ length: 8 * STEPS + 1 }, (_, i) => axisAngleMat3(a, ((Math.PI / 4) * i) / STEPS)));

const cache = new Map<string, boolean>();

/**
 * Does `mover`, turning about axis `axis` (index into AXIS, positive sense) from `seg` x 45 degrees to
 * (seg + 1) x 45 degrees away from its pose, hit `still`? With `flexWings`, two wings may pass each other: a core
 * turn with diagonal side bars needs the thin wings to spring past one another (the real puzzle is "floppy" and
 * "catches a bit" there); blades and posts never pass anything.
 */
export function sweep45Hits(mover: Body, axis: number, seg: number, still: Body, flexWings = false): boolean {
  const key = `${bodyKey(mover)}|${axis}|${seg}|${bodyKey(still)}|${flexWings ? 'f' : ''}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const result = computeSweep(bodyHulls(mover), axis, seg, bodyHulls(still), flexWings);
  cache.set(key, result);
  return result;
}

function computeSweep(mover: readonly Hull[], axis: number, seg: number, still: readonly Hull[], flexWings: boolean): boolean {
  const mats = stepMats[axis].slice(seg * STEPS, (seg + 1) * STEPS + 1);
  for (const m of mover) {
    // Quick reject: the mover's bounding sphere stays on a circle about the axis.
    const ax = AXIS[axis];
    const along = dot(m.c, ax);
    const ring = Math.hypot(...(sub(m.c, scale(ax, along)) as unknown as [number, number, number]));
    for (const s of still) {
      if (flexWings && m.wing && s.wing) continue;
      const sa = dot(s.c, ax);
      const sr = Math.hypot(...(sub(s.c, scale(ax, sa)) as unknown as [number, number, number]));
      const reach = m.r + s.r;
      if (Math.abs(along - sa) > reach || Math.abs(ring - sr) > reach) continue;
      let prev = transformHull(m, mats[0]);
      for (let i = 1; i <= STEPS; i++) {
        const next = transformHull(m, mats[i]);
        const cx = (prev.c[0] + next.c[0]) / 2;
        const cy = (prev.c[1] + next.c[1]) / 2;
        const cz = (prev.c[2] + next.c[2]) / 2;
        const half = Math.hypot(prev.c[0] - next.c[0], prev.c[1] - next.c[1], prev.c[2] - next.c[2]) / 2;
        if (Math.hypot(cx - s.c[0], cy - s.c[1], cz - s.c[2]) <= m.r + half + s.r) {
          const both = new Float64Array(prev.pts.length * 2);
          both.set(prev.pts);
          both.set(next.pts, prev.pts.length);
          if (hullsIntersect(both, s.pts)) return true;
        }
        prev = next;
      }
    }
  }
  return false;
}

/** Do two resting bodies overlap? With `flexWings`, two wings pressed into each other don't count. */
export function bodiesOverlap(a: Body, b: Body, flexWings = false): boolean {
  for (const x of bodyHulls(a))
    for (const y of bodyHulls(b)) {
      if (flexWings && x.wing && y.wing) continue;
      if (hullsIntersect(x.pts, y.pts)) return true;
    }
  return false;
}

const pressCache = new Map<string, boolean>();
/** Are two resting bodies' thin parts (wings, cap slabs) pressed into each other? (cached) */
export function thinPressed(a: Body, b: Body): boolean {
  const key = `${bodyKey(a)}|${bodyKey(b)}`;
  let r = pressCache.get(key);
  if (r === undefined) {
    r = false;
    for (const x of bodyHulls(a)) for (const y of bodyHulls(b)) if (x.wing && y.wing && hullsIntersect(x.pts, y.pts)) r = true;
    pressCache.set(key, r);
  }
  return r;
}

/** Index into AXIS of the axis `v` (a signed cube axis). */
export const axisIndex = (v: Vec3): number => AXIS.findIndex((a) => a[0] === v[0] && a[1] === v[1] && a[2] === v[2]);
