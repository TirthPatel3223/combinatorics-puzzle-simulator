import { type Plane, complement, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polygonArea, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { IDENTITY3, type Mat3, type Vec3, axisAngleMat3, dot, length, mat3Equal, mat3Mul, mat3Vec } from '../puzzle/vec';
import { OrientationTable } from '../quantum4/orient';
import { forPuzzle, stored } from '../render/modelStore';
import { STRADDLE_TOL, VIEW_RADIUS } from './config';
import { type OctaId, type OctaSpec, type GripSpec, OCTA_SPECS, type RawPlane, unit } from './specs';

export interface OctaSticker {
  readonly face: number;
  readonly normal: Vec3;
  readonly verts: readonly Vec3[];
}

export interface OctaPiece {
  readonly id: number;
  readonly atom: ConvexPolyhedron;
  readonly centroid: Vec3;
  readonly stickers: readonly OctaSticker[];
  /** Cut planes on this piece's surface, as the plane's own distance and unit normal with d >= 0. */
  readonly cuts: readonly Plane[];
}

export interface Grip extends GripSpec {
  readonly index: number;
  readonly normal: Vec3;
  /** Angle of one step. */
  readonly step: number;
  /** The part that turns: for each plane, whether its pieces lie beyond it. */
  readonly bounds: ReadonlyArray<{ readonly plane: number; readonly beyond: boolean }>;
}

export interface OctaModel {
  readonly spec: OctaSpec;
  /** Model units per unit of the spec's planes, and per millimetre. */
  readonly k: number;
  readonly mm: number;
  readonly faces: readonly Plane[];
  /** Pieces with stickers first (`surface` of them), then the hidden cells that fill the inside. */
  readonly pieces: readonly OctaPiece[];
  readonly surface: number;
  readonly stickerCount: number;
  /** The planes along which parts turn. */
  readonly planes: readonly Plane[];
  readonly grips: readonly Grip[];
  readonly gripById: ReadonlyMap<string, Grip>;
  /** Rotations that carry the solved shape onto itself. */
  readonly group: readonly Mat3[];
  readonly table: OrientationTable;
}

function split(poly: ConvexPolyhedron, plane: Plane): ConvexPolyhedron[] {
  let out = false;
  let within = false;
  for (const v of poly.vertices) {
    const s = signedDistance(plane, v);
    if (s > 1e-7) out = true;
    else if (s < -1e-7) within = true;
  }
  if (!out || !within) return [poly];
  const own = poly.faces.map((f) => f.plane);
  return [plane, complement(plane)].flatMap((p) => polyhedronFromPlanes([...own, p], 1e-9) ?? []);
}

/** Rotations of the 24 of a cube that carry the set of face planes onto itself. */
function symmetries(faces: readonly Plane[]): Mat3[] {
  const quarter = [axisAngleMat3([1, 0, 0], Math.PI / 2), axisAngleMat3([0, 1, 0], Math.PI / 2)];
  const all: Mat3[] = [IDENTITY3];
  for (let i = 0; i < all.length; i++) {
    for (const q of quarter) {
      const m = mat3Mul(q, all[i]).map((x) => Math.round(x) + 0) as unknown as Mat3;
      if (!all.some((e) => mat3Equal(e, m))) all.push(m);
    }
  }
  return all.filter((m) => faces.every((f) => {
    const n = mat3Vec(m, f.n);
    return faces.some((g) => Math.abs(g.d - f.d) < 1e-6 && dot(g.n, n) > 1 - 1e-6);
  }));
}

type Found = Omit<OctaPiece, 'id'>;
/** Cuts the solid up: the pieces with stickers, and those that only fill the inside. */
function findPieces(spec: OctaSpec, faces: readonly Plane[], raw: (p: RawPlane, k: number) => Plane, k: number): { readonly outside: readonly Found[]; readonly hidden: readonly Found[] } {
  let cells = [polyhedronFromPlanes(faces)!];
  for (const c of spec.cuts) cells = cells.flatMap((p) => split(p, raw(c, k)));
  for (const c of spec.localCuts) {
    const within = c.within.map((w) => raw(w, k));
    cells = cells.flatMap((p) => (within.every((w) => p.vertices.every((v) => signedDistance(w, v) > -1e-7)) ? split(p, raw(c, k)) : [p]));
  }

  const isFace = (p: Plane) => faces.findIndex((f) => Math.abs(f.d - p.d) < 1e-6 && dot(f.n, p.n) > 1 - 1e-7);
  const made = cells.map((atom): Found => {
    const stickers: OctaSticker[] = [];
    const cuts: Plane[] = [];
    for (const f of atom.faces) {
      const face = isFace(f.plane);
      if (face >= 0) stickers.push({ face, normal: faces[face].n, verts: f.verts.map((i) => atom.vertices[i]) });
      else cuts.push(f.plane.d >= 0 ? f.plane : complement(f.plane));
    }
    return { atom, centroid: atom.centroid, stickers, cuts };
  });
  const area = (p: (typeof made)[number]) => p.stickers.reduce((s, x) => s + polygonArea(x.verts, x.normal), 0);
  const order = (a: Vec3, b: Vec3) => {
    for (const i of [1, 2, 0]) if (Math.abs(a[i] - b[i]) > 1e-6) return b[i] - a[i];
    return 0;
  };
  const outside = made.filter((p) => area(p) > 0).sort((a, b) => order(a.centroid, b.centroid));
  const hidden = made.filter((p) => area(p) === 0).sort((a, b) => order(a.centroid, b.centroid));
  return { outside, hidden };
}

export function buildModel(spec: OctaSpec): OctaModel {
  const raw = (p: RawPlane, k = 1): Plane => {
    const h = halfSpace(p.n, p.d);
    return { n: h.n, d: h.d * k };
  };
  const solid0 = polyhedronFromPlanes(spec.faces.map((f) => raw(f)));
  if (!solid0) throw new Error(`${spec.id}: no solid`);
  const k = VIEW_RADIUS / Math.max(...solid0.vertices.map((v) => length(v)));
  const faces = spec.faces.map((f) => raw(f, k));

  const { outside, hidden } = stored('pieces', () => findPieces(spec, faces, raw, k));

  // The planes parts turn along, each once, with d >= 0.
  const planes: Plane[] = [];
  const planeOf = (n: Vec3, d: number): { plane: number; same: boolean } => {
    for (let i = 0; i < planes.length; i++) {
      const c = dot(planes[i].n, n);
      if (c > 1 - 1e-9 && Math.abs(planes[i].d - d) < 1e-9) return { plane: i, same: true };
      if (c < -1 + 1e-9 && Math.abs(planes[i].d + d) < 1e-9) return { plane: i, same: false };
    }
    if (d < -1e-12) {
      planes.push({ n: [-n[0], -n[1], -n[2]], d: -d });
      return { plane: planes.length - 1, same: false };
    }
    planes.push({ n, d });
    return { plane: planes.length - 1, same: true };
  };
  const grips = spec.rows.flatMap((r) => r.grips).map((g, index): Grip => {
    const normal = unit(g.n);
    const lo = planeOf(normal, (g.lo * k) / length(g.n));
    const bounds = [{ plane: lo.plane, beyond: lo.same }];
    if (g.hi !== null) {
      const hi = planeOf(normal, (g.hi * k) / length(g.n));
      bounds.push({ plane: hi.plane, beyond: !hi.same });
    }
    return { ...g, index, normal, step: (2 * Math.PI) / g.order, bounds };
  });

  return {
    spec,
    k,
    mm: k / spec.unitMm,
    faces,
    pieces: [...outside, ...hidden].map((p, id) => ({ id, ...p })),
    surface: outside.length,
    stickerCount: outside.reduce((s, p) => s + p.stickers.length, 0),
    planes,
    grips,
    gripById: new Map(grips.map((g) => [g.id, g])),
    group: symmetries(faces),
    table: new OrientationTable(),
  };
}

const models = new Map<OctaId, OctaModel>();
export function octaModel(id: OctaId): OctaModel {
  let m = models.get(id);
  if (!m) models.set(id, (m = forPuzzle(id, () => buildModel(OCTA_SPECS[id]))));
  return m;
}

export const BEHIND = 1;
export const BEYOND = 2;
export const ACROSS = 3;
/** Where a piece turned by `m` lies against a plane. */
export function sideOf(piece: OctaPiece, m: Mat3, plane: Plane): number {
  // n . (m v) = (m^T n) . v
  const [x, y, z] = plane.n;
  const a = m[0] * x + m[3] * y + m[6] * z;
  const b = m[1] * x + m[4] * y + m[7] * z;
  const c = m[2] * x + m[5] * y + m[8] * z;
  let lo = false;
  let hi = false;
  for (const v of piece.atom.vertices) {
    const s = a * v[0] + b * v[1] + c * v[2] - plane.d;
    if (s > STRADDLE_TOL) hi = true;
    else if (s < -STRADDLE_TOL) lo = true;
  }
  return hi && lo ? ACROSS : hi ? BEYOND : BEHIND;
}
