import { type Vec3, dot, length, normalize, scale, sub } from '../puzzle/vec';
import { CONE_HALF_ANGLE, type FaceId, S } from './config';

/**
 * Cut geometry of the LimCube 3x3 Dreidel. Coordinates: x = R, y = U, z = F; the cube is [-1, 1]^3.
 *
 *  - six slice planes x, y, z = +-S (the 3x3 cuts), everywhere;
 *  - per corner a cone with apex (S, S, S) * corner and half-angle arccos(1/sqrt 3). Everything inside
 *    the cone is the corner's "unit"; the unit turns about the body diagonal in steps of 60 degrees;
 *  - inside a unit the six planes n . p = S with n = the images of e_x under 60 degree turns about the
 *    corner axis (in the corner's frame: e_x, (2,2,-1)/3, e_y, (-1,2,2)/3, e_z, (2,-1,2)/3). The
 *    plane set is invariant under those turns, so a turned unit never straddles a slice plane.
 *
 * Every piece is a convex cell: a signature (which cone, which side of each plane) names it.
 */

export const FACE_NORMAL: Readonly<Record<FaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};
export const FACES: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

export function faceOf(n: Vec3, eps = 1e-6): FaceId | null {
  for (const f of FACES) {
    const m = FACE_NORMAL[f];
    if (Math.abs(m[0] - n[0]) < eps && Math.abs(m[1] - n[1]) < eps && Math.abs(m[2] - n[2]) < eps) return f;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------
// Corners

export const CORNER_NAMES = ['UFR', 'UFL', 'UBR', 'UBL', 'DFR', 'DFL', 'DBR', 'DBL'] as const;
export type CornerName = (typeof CORNER_NAMES)[number];

export interface CornerDef {
  readonly id: number;
  readonly name: CornerName;
  /** (+-1, +-1, +-1). */
  readonly sign: Vec3;
  /** Unit outward axis. */
  readonly axis: Vec3;
  /** Cone apex: the inner vertex of the corner cubie. */
  readonly apex: Vec3;
  /** Lowercase turn name, e.g. 'ufr'. */
  readonly turn: string;
}

export const CORNERS: readonly CornerDef[] = CORNER_NAMES.map((name, id) => {
  const sign: Vec3 = [name.includes('R') ? 1 : -1, name.includes('U') ? 1 : -1, name.includes('F') ? 1 : -1];
  return { id, name, sign, axis: normalize(sign), apex: scale(sign, S), turn: name.toLowerCase() };
});

export const cornerByName = (name: string): CornerDef | null =>
  CORNERS.find((c) => c.name === name.toUpperCase()) ?? null;

const SIN_HALF = Math.sin(CONE_HALF_ANGLE);
const COS_HALF = Math.cos(CONE_HALF_ANGLE);

/** Signed distance from the corner's cone surface: negative inside, exact near the surface. */
export function coneG(c: CornerDef, p: Vec3): number {
  const v = sub(p, c.apex);
  const h = dot(v, c.axis);
  const r = Math.sqrt(Math.max(0, dot(v, v) - h * h));
  return r * COS_HALF - h * SIN_HALF;
}

/** Unit gradient of `coneG` (outward from the cone). */
export function coneNormal(c: CornerDef, p: Vec3): Vec3 {
  const v = sub(p, c.apex);
  const h = dot(v, c.axis);
  const radial = sub(v, scale(c.axis, h));
  const r = length(radial);
  const out: Vec3 = r < 1e-12 ? [0, 0, 0] : scale(radial, 1 / r);
  return normalize(sub(scale(out, COS_HALF), scale(c.axis, SIN_HALF)));
}

// ------------------------------------------------------------------------------------------------
// Planes of a unit

const T = 1 / 3;
/** The six plane normals of a unit in the corner's own frame (all coordinates positive). */
export const UNIT_NORMALS: readonly Vec3[] = [
  [1, 0, 0],
  [2 * T, 2 * T, -T],
  [0, 1, 0],
  [-T, 2 * T, 2 * T],
  [0, 0, 1],
  [2 * T, -T, 2 * T],
];

/** World normal of unit plane k of a corner. */
export const unitNormal = (c: CornerDef, k: number): Vec3 => {
  const n = UNIT_NORMALS[k];
  return [n[0] * c.sign[0], n[1] * c.sign[1], n[2] * c.sign[2]];
};

// ------------------------------------------------------------------------------------------------
// Constraints of a cell

export type Constraint =
  /** The region n . p >= c. */
  | { readonly kind: 'plane'; readonly n: Vec3; readonly c: number }
  /** Inside (or outside) the cone of a corner. */
  | { readonly kind: 'cone'; readonly corner: number; readonly inside: boolean };

/** How deep p lies inside a constraint (positive inside the region, ~0 on the cut). */
export function depthOf(k: Constraint, p: Vec3): number {
  if (k.kind === 'plane') return dot(k.n, p) - k.c;
  const g = coneG(CORNERS[k.corner], p);
  return k.inside ? -g : g;
}

// ------------------------------------------------------------------------------------------------
// Signatures

/** The cell of a point: 'u<corner>:<plane bits>' inside a unit, 'o<slab x><slab y><slab z>' outside. */
export function signature(p: Vec3): string {
  for (const c of CORNERS) {
    if (coneG(c, p) < 0) {
      let bits = 0;
      for (let k = 0; k < 6; k++) if (dot(unitNormal(c, k), p) >= S) bits |= 1 << k;
      return `u${c.id}:${bits}`;
    }
  }
  const slab = (x: number) => (x > S ? 2 : x < -S ? 0 : 1);
  return `o${slab(p[0])}${slab(p[1])}${slab(p[2])}`;
}

/** The constraints that define the cell with a given signature. */
export function constraintsOf(sig: string): Constraint[] {
  const out: Constraint[] = [];
  if (sig[0] === 'u') {
    const [id, bitsText] = sig.slice(1).split(':');
    const c = CORNERS[Number(id)];
    const bits = Number(bitsText);
    out.push({ kind: 'cone', corner: c.id, inside: true });
    for (let k = 0; k < 6; k++) {
      const n = unitNormal(c, k);
      out.push(
        bits & (1 << k)
          ? { kind: 'plane', n, c: S }
          : { kind: 'plane', n: scale(n, -1), c: -S },
      );
    }
    return out;
  }
  for (const c of CORNERS) out.push({ kind: 'cone', corner: c.id, inside: false });
  for (let a = 0; a < 3; a++) {
    const e: [number, number, number] = [0, 0, 0];
    e[a] = 1;
    const slab = Number(sig[1 + a]);
    const n = e as Vec3;
    if (slab === 2) out.push({ kind: 'plane', n, c: S });
    else if (slab === 0) out.push({ kind: 'plane', n: scale(n, -1), c: S });
    else out.push({ kind: 'plane', n, c: -S }, { kind: 'plane', n: scale(n, -1), c: -S });
  }
  return out;
}

/** The smallest depth over all constraints and the cube: positive inside the cell. */
export function cellDepth(constraints: readonly Constraint[], p: Vec3): number {
  let d = 1 - Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  for (const k of constraints) {
    const v = depthOf(k, p);
    if (v < d) d = v;
  }
  return d;
}

// ------------------------------------------------------------------------------------------------
// Turns

export const LAYER_TURNS = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'] as const;
export type LayerTurn = (typeof LAYER_TURNS)[number];
export type TurnName = LayerTurn | string;

export interface LayerDef {
  readonly name: LayerTurn;
  /** Rotation axis (the direction a positive angle turns about). */
  readonly axis: Vec3;
  /** Coordinate axis index 0..2 that the layer is a slab of. */
  readonly coord: 0 | 1 | 2;
  /** The layer is lo <= p[coord] <= hi. */
  readonly lo: number;
  readonly hi: number;
  /** Notation: turning clockwise as seen along this face's outward direction. */
  readonly face: FaceId;
}

const INF = Number.POSITIVE_INFINITY;
export const LAYERS: Readonly<Record<LayerTurn, LayerDef>> = {
  R: { name: 'R', axis: [1, 0, 0], coord: 0, lo: S, hi: INF, face: 'R' },
  L: { name: 'L', axis: [-1, 0, 0], coord: 0, lo: -INF, hi: -S, face: 'L' },
  U: { name: 'U', axis: [0, 1, 0], coord: 1, lo: S, hi: INF, face: 'U' },
  D: { name: 'D', axis: [0, -1, 0], coord: 1, lo: -INF, hi: -S, face: 'D' },
  F: { name: 'F', axis: [0, 0, 1], coord: 2, lo: S, hi: INF, face: 'F' },
  B: { name: 'B', axis: [0, 0, -1], coord: 2, lo: -INF, hi: -S, face: 'B' },
  // slices follow the neighbouring face: M like L, E like D, S like F
  M: { name: 'M', axis: [-1, 0, 0], coord: 0, lo: -S, hi: S, face: 'L' },
  E: { name: 'E', axis: [0, -1, 0], coord: 1, lo: -S, hi: S, face: 'D' },
  S: { name: 'S', axis: [0, 0, 1], coord: 2, lo: -S, hi: S, face: 'F' },
};

export const isLayerTurn = (t: string): t is LayerTurn => t.length === 1 && t in LAYERS;

/** Unit rotation axis of a turn (corner turns: the outward axis). */
export function axisOf(t: string): Vec3 {
  if (isLayerTurn(t)) return LAYERS[t].axis;
  return cornerByName(t)!.axis;
}

export const ALL_TURNS: readonly string[] = [...LAYER_TURNS, ...CORNERS.map((c) => c.turn)];
