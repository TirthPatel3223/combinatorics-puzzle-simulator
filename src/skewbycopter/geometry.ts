import { type Vec3, add, cross, dot, normalize, scale, sub } from '../puzzle/vec';

/**
 * Cut geometry of the MF8 Skewby Cube (Skewb version), designer Mr. Fok.
 *
 * Coordinates: x = R, y = U, z = F; the cube is [-1,1]^3.
 *
 * Every cut passes through the centre of the cube, so a cut is a circle on the unit sphere and a
 * piece is a region of that sphere (extruded from the core to the cube surface):
 *
 *  - 12 edge cuts: cones of half-angle 45° about the edge axes (fitted to a face-on photo: 44.97°,
 *    apex 0). Each passes through the centres of the two faces beside its edge.
 *  - 4 skewb cuts: the planes through the centre square to the body diagonals.
 *  - 24 "X" cones: the same 45° cone carried by one 70.53° jumble turn (as on the Curvy Copter
 *    Plus), which splits off the small triangle beside each face centre.
 *  - the Skewby cut: for each edge the plane through the centre square to that edge, used only to
 *    split the edge's two middle pieces. Turning the edge 54.74° or 125.26° lays it onto a skewb cut.
 */

export type CubeFace = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACES: readonly CubeFace[] = ['U', 'D', 'F', 'B', 'R', 'L'];
export const FACE_NORMAL: Readonly<Record<CubeFace, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

/** Name of an axis-aligned unit vector, or null. */
export function faceOf(n: Vec3, eps = 1e-6): CubeFace | null {
  for (const f of FACES) {
    const m = FACE_NORMAL[f];
    if (Math.abs(m[0] - n[0]) < eps && Math.abs(m[1] - n[1]) < eps && Math.abs(m[2] - n[2]) < eps) return f;
  }
  return null;
}

/** cos 45°: a point of the unit sphere is inside an edge cut when axis·p is larger than this. */
export const CAP = Math.SQRT1_2;

export const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;
export type EdgeName = (typeof EDGES)[number];
export const CORNERS = ['UFR', 'UFL', 'UBR', 'UBL', 'DFR', 'DFL', 'DBR', 'DBL'] as const;
export type CornerName = (typeof CORNERS)[number];
export type TurnName = EdgeName | CornerName;
export const TURNS: readonly TurnName[] = [...EDGES, ...CORNERS];

const direction = (name: string): Vec3 =>
  [...name].reduce<Vec3>((v, f) => add(v, FACE_NORMAL[f as CubeFace]), [0, 0, 0]);

/** Edge midpoint or cube corner of a turn (also its click handle). */
export const HANDLE: Readonly<Record<TurnName, Vec3>> = Object.fromEntries(
  TURNS.map((t) => [t, direction(t)]),
) as unknown as Record<TurnName, Vec3>;

/** Unit axis of each turn. */
export const AXIS: Readonly<Record<TurnName, Vec3>> = Object.fromEntries(
  TURNS.map((t) => [t, normalize(HANDLE[t])]),
) as unknown as Record<TurnName, Vec3>;

export const isEdge = (t: TurnName): t is EdgeName => t.length === 2;

/** A turn moves the part of the puzzle with axis·p above this (unit sphere). */
export const THRESHOLD = (t: TurnName): number => (isEdge(t) ? CAP : 0);

/** A turn name from face letters in any order ("FU" -> "UF"), or null. */
export function turnOf(letters: string): TurnName | null {
  const set = [...letters.toUpperCase()].sort().join('');
  return TURNS.find((t) => [...t].sort().join('') === set) ?? null;
}

/** Axis of the X cone of the face-corner slot on `face` next to `corner` = (±1,±1,±1). */
export function xAxis(face: Vec3, corner: Vec3): Vec3 {
  const perp = sub(corner, scale(face, dot(corner, face)));
  return normalize(sub(scale(face, 4), perp));
}

/**
 * One bound of a piece on the unit sphere: the piece is where `side * (n·p - c) > 0`.
 * c = CAP is a cone (edge or X cut), c = 0 a plane (skewb or Skewby cut).
 */
export interface Bound {
  readonly n: Vec3;
  readonly c: number;
  readonly side: 1 | -1;
}

/** The value of a bound at a point of the unit sphere: positive inside the piece. */
export const boundValue = (b: Bound, p: Vec3): number => b.side * (dot(b.n, p) - b.c);

export const insideBounds = (bounds: readonly Bound[], p: Vec3, eps = 0): boolean =>
  bounds.every((b) => boundValue(b, p) > -eps);

/** A stretch of a bound's circle that forms part of a region's border. */
export interface Arc {
  readonly bound: number;
  /** Circle: centre + radius * (u cos φ + v sin φ), for φ in [from, from + sweep]. */
  readonly centre: Vec3;
  readonly u: Vec3;
  readonly v: Vec3;
  readonly radius: number;
  readonly from: number;
  readonly sweep: number;
}

/** A piece's region of the sphere: its bounds, corner points and border arcs. */
export interface Region {
  readonly bounds: readonly Bound[];
  readonly vertices: readonly Vec3[];
  readonly arcs: readonly Arc[];
}

const EPS = 1e-9;
const TWO_PI = 2 * Math.PI;

/** An orthonormal basis (u, v) perpendicular to a unit vector n, with u x v = n. */
export function perpBasis(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  return [u, cross(n, u)];
}

/** Points where two bound circles meet. */
function intersections(a: Bound, b: Bound): Vec3[] {
  const k = dot(a.n, b.n);
  const det = 1 - k * k;
  if (det < EPS) return [];
  const alpha = (a.c - k * b.c) / det;
  const beta = (b.c - k * a.c) / det;
  const base = add(scale(a.n, alpha), scale(b.n, beta));
  const rest = 1 - dot(base, base);
  if (rest < -1e-9) return [];
  if (rest < 1e-9) return [normalize(base)]; // tangent circles
  const d = cross(a.n, b.n);
  const t = Math.sqrt(rest / dot(d, d));
  return [add(base, scale(d, t)), add(base, scale(d, -t))];
}

export function pointOnArc(a: Arc, t: number): Vec3 {
  const phi = a.from + t * a.sweep;
  return add(a.centre, add(scale(a.u, a.radius * Math.cos(phi)), scale(a.v, a.radius * Math.sin(phi))));
}

export function buildRegion(bounds: readonly Bound[]): Region {
  const vertices: Vec3[] = [];
  const same = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-6;
  for (let i = 0; i < bounds.length; i++) {
    for (let j = i + 1; j < bounds.length; j++) {
      for (const p of intersections(bounds[i], bounds[j])) {
        if (insideBounds(bounds, p, 1e-8) && !vertices.some((q) => same(p, q))) vertices.push(p);
      }
    }
  }
  const arcs: Arc[] = [];
  bounds.forEach((b, i) => {
    const [u, v] = perpBasis(b.n);
    const centre = scale(b.n, b.c);
    const radius = Math.sqrt(1 - b.c * b.c);
    const angles = vertices
      .filter((p) => Math.abs(boundValue(b, p)) < 1e-6)
      .map((p) => Math.atan2(dot(sub(p, centre), v), dot(sub(p, centre), u)))
      .sort((p, q) => p - q);
    angles.forEach((from, k) => {
      const next = angles[(k + 1) % angles.length];
      const sweep = angles.length === 1 ? TWO_PI : (next - from + TWO_PI) % TWO_PI;
      if (sweep < 1e-7) return;
      const arc: Arc = { bound: i, centre, u, v, radius, from, sweep };
      // The stretch is border when its middle satisfies every other bound.
      if (bounds.every((o, j) => j === i || boundValue(o, pointOnArc(arc, 0.5)) > 1e-10)) arcs.push(arc);
    });
  });
  // Corner points not on any border arc come from bounds that don't shape the region: drop them.
  const onArc = (p: Vec3) => arcs.some((a) => same(p, pointOnArc(a, 0)) || same(p, pointOnArc(a, 1)));
  return { bounds, vertices: vertices.filter(onArc), arcs };
}

/** Largest value of d·p over a region of the unit sphere (d a unit vector). */
export function regionMax(r: Region, d: Vec3): number {
  if (insideBounds(r.bounds, d, -1e-12)) return 1;
  let best = -1;
  for (const p of r.vertices) best = Math.max(best, dot(d, p));
  for (const a of r.arcs) {
    const du = dot(d, a.u);
    const dv = dot(d, a.v);
    const phi = Math.atan2(dv, du);
    if ((((phi - a.from) % TWO_PI) + TWO_PI) % TWO_PI <= a.sweep) {
      best = Math.max(best, dot(d, a.centre) + a.radius * Math.hypot(du, dv));
    }
  }
  return best;
}

export const regionMin = (r: Region, d: Vec3): number => -regionMax(r, [-d[0], -d[1], -d[2]]);
