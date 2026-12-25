import { type Plane, complement, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { IDENTITY3, type Mat3, type Vec3, add, axisAngleMat3, distance, dot, length, mat3Equal, mat3Mul, normalize, scale, sub } from '../puzzle/vec';
import { OrientationTable } from '../quantum4/orient';
import { STRADDLE_TOL, VIEW_RADIUS } from './config';
import { FACE_NORMALS, type GripSpec, type RawPlane, TETRA_SPECS, type TetraId, type TetraSpec, V } from './specs';

/** One colour of a tile. Most tiles have one; on the Trefoil a tile can lie across two colours. */
export interface TilePart {
  readonly colour: number;
  readonly verts: readonly Vec3[];
  readonly centre: Vec3;
}

/** An outer face of a piece. */
export interface TetraTile {
  /** The face of the puzzle it points along: D, R, L, F. */
  readonly face: number;
  readonly normal: Vec3;
  readonly verts: readonly Vec3[];
  readonly parts: readonly TilePart[];
  /** Index of the piece's own face. */
  readonly side: number;
}

export interface TetraPiece {
  readonly id: number;
  readonly atom: ConvexPolyhedron;
  readonly centroid: Vec3;
  readonly stickers: readonly TetraTile[];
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

export interface TetraModel {
  readonly spec: TetraSpec;
  /** Model units per unit of the spec's planes, and per millimetre. */
  readonly k: number;
  readonly mm: number;
  /** Faces of the big tetrahedron: D, R, L, F. */
  readonly faces: readonly Plane[];
  /** False for the four fused Pyraminxes, whose turns never change the shape. */
  readonly convex: boolean;
  /** Pieces with an outer face first (`surface` of them), then the hidden cells that fill the inside. */
  readonly pieces: readonly TetraPiece[];
  readonly surface: number;
  readonly tileCount: number;
  /** The planes along which parts turn. */
  readonly planes: readonly Plane[];
  readonly grips: readonly Grip[];
  readonly gripById: ReadonlyMap<string, Grip>;
  /** The twelve rotations of a tetrahedron. */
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

/** The part of a flat polygon where `n . x >= d`. */
export function clipPolygon(verts: readonly Vec3[], n: Vec3, d: number): Vec3[] {
  const out: Vec3[] = [];
  verts.forEach((a, i) => {
    const b = verts[(i + 1) % verts.length];
    const [sa, sb] = [dot(n, a) - d, dot(n, b) - d];
    if (sa >= -1e-9) out.push(a);
    if ((sa > 1e-9 && sb < -1e-9) || (sa < -1e-9 && sb > 1e-9)) out.push(add(a, scale(sub(b, a), sa / (sa - sb))));
  });
  return out;
}

export const meanOf = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / pts.length);

/** The corners a colour can be nearest to on a face, with the lines between them. */
export function zoneCuts(face: number, corner: number): Vec3[] {
  return [0, 1, 2, 3].filter((j) => j !== face && j !== corner).map((j) => normalize(sub(V[corner], V[j])));
}

function tileParts(spec: TetraSpec, face: number, verts: readonly Vec3[]): TilePart[] {
  if (!spec.zones) return [{ colour: spec.colour(face, 0), verts, centre: meanOf(verts) }];
  return [0, 1, 2, 3].flatMap((corner) => {
    if (corner === face) return [];
    let poly = verts;
    for (const n of zoneCuts(face, corner)) poly = clipPolygon(poly, n, 0);
    // Ignore slivers that only touch the line.
    const mid = poly.length ? meanOf(poly) : null;
    if (!mid || poly.length < 3 || Math.max(...poly.map((p) => distance(p, mid))) < 1e-5) return [];
    return [{ colour: spec.colour(face, corner), verts: poly, centre: mid }];
  });
}

function tetraGroup(): Mat3[] {
  const all: Mat3[] = [IDENTITY3];
  const turns = [axisAngleMat3(V[0], (2 * Math.PI) / 3), axisAngleMat3(V[1], (2 * Math.PI) / 3)];
  for (let i = 0; i < all.length; i++) {
    for (const t of turns) {
      const m = mat3Mul(t, all[i]);
      if (!all.some((e) => mat3Equal(e, m))) all.push(m);
    }
  }
  return all;
}

export function buildModel(spec: TetraSpec): TetraModel {
  const raw = (p: RawPlane, s = 1): Plane => {
    const h = halfSpace(p.n, p.d);
    return { n: h.n, d: h.d * s };
  };
  const beyond = (p: RawPlane) => complement(raw(p));
  const tetra = FACE_NORMALS.map((n): Plane => ({ n, d: 1 }));
  const solid = polyhedronFromPlanes(tetra)!;

  let cells = [solid];
  for (const c of spec.cuts) cells = cells.flatMap((p) => split(p, raw(c)));
  for (const c of spec.localCuts) {
    const within = c.within.map((w) => raw(w));
    cells = cells.flatMap((p) => (within.every((w) => p.vertices.every((v) => signedDistance(w, v) > -1e-7)) ? split(p, raw(c)) : [p]));
  }
  if (spec.whole.length) {
    const inside = (p: ConvexPolyhedron, region: readonly RawPlane[]) => region.every((w) => signedDistance(raw(w), p.centroid) > -1e-7);
    cells = cells.filter((p) => !spec.whole.some((r) => inside(p, r)));
    cells.push(...spec.whole.map((r) => polyhedronFromPlanes([...tetra, ...r.map(beyond)])!));
  }
  if (spec.union.length) cells = cells.filter((p) => spec.union.some((body) => body.every((w) => signedDistance(raw(w), p.centroid) < 0)));

  // Real scale: the furthest corner sits at VIEW_RADIUS.
  const corners = cells.flatMap((p) => p.vertices);
  const k = VIEW_RADIUS / Math.max(...corners.map((v) => length(v)));
  let across = 0;
  for (const a of corners) for (const b of corners) across = Math.max(across, distance(a, b));
  cells = cells.map((p) => polyhedronFromPlanes(p.faces.map((f) => ({ n: f.plane.n, d: f.plane.d * k })), 1e-12)!);
  const faces = tetra.map((f): Plane => ({ n: f.n, d: k }));
  const convex = spec.union.length === 0;

  // A face is an outer one when it lies on the tetrahedron, or on a fused solid when no other cell covers it.
  const spot = (v: Vec3) => v.map((x) => Math.round(x * 1e5) + 0).join();
  const covered = new Map<string, number>();
  if (!convex) for (const p of cells) for (const f of p.faces) {
    const key = spot(meanOf(f.verts.map((i) => p.vertices[i])));
    covered.set(key, (covered.get(key) ?? 0) + 1);
  }
  const made = cells.map((atom) => {
    const stickers: TetraTile[] = [];
    const cuts: Plane[] = [];
    atom.faces.forEach((f, side) => {
      const face = FACE_NORMALS.findIndex((n) => dot(n, f.plane.n) > 1 - 1e-7);
      const verts = f.verts.map((i) => atom.vertices[i]);
      const out = convex ? face >= 0 && Math.abs(f.plane.d - k) < 1e-6 : covered.get(spot(meanOf(verts))) === 1;
      if (out) stickers.push({ face, normal: f.plane.n, verts, parts: tileParts(spec, face, verts), side });
      if (!out || !convex) cuts.push(f.plane.d >= 0 ? f.plane : complement(f.plane));
    });
    return { atom, centroid: atom.centroid, stickers, cuts };
  });
  const order = (a: { centroid: Vec3 }, b: { centroid: Vec3 }) => {
    for (const i of [1, 2, 0]) if (Math.abs(a.centroid[i] - b.centroid[i]) > 1e-6) return b.centroid[i] - a.centroid[i];
    return 0;
  };
  const outside = made.filter((p) => p.stickers.length).sort(order);
  const hidden = made.filter((p) => !p.stickers.length).sort(order);

  // The planes parts turn along, each once, with d >= 0.
  const planes: Plane[] = [];
  const planeOf = (n: Vec3, d: number): { plane: number; same: boolean } => {
    for (let i = 0; i < planes.length; i++) {
      const c = dot(planes[i].n, n);
      if (c > 1 - 1e-9 && Math.abs(planes[i].d - d) < 1e-9) return { plane: i, same: true };
      if (c < -1 + 1e-9 && Math.abs(planes[i].d + d) < 1e-9) return { plane: i, same: false };
    }
    const flip = d < -1e-12;
    planes.push(flip ? { n: scale(n, -1), d: -d } : { n, d });
    return { plane: planes.length - 1, same: !flip };
  };
  const grips = spec.rows.flatMap((r) => r.grips).map((g, index): Grip => {
    const normal = normalize(g.n);
    const lo = planeOf(normal, g.lo * k);
    const bounds = [{ plane: lo.plane, beyond: lo.same }];
    if (g.hi !== null) {
      const hi = planeOf(normal, g.hi * k);
      bounds.push({ plane: hi.plane, beyond: !hi.same });
    }
    return { ...g, index, normal, step: (2 * Math.PI) / g.order, bounds };
  });

  return {
    spec,
    k,
    mm: (across * k) / spec.acrossMm,
    faces,
    convex,
    pieces: [...outside, ...hidden].map((p, id) => ({ id, ...p })),
    surface: outside.length,
    tileCount: outside.reduce((s, p) => s + p.stickers.length, 0),
    planes,
    grips,
    gripById: new Map(grips.map((g) => [g.id, g])),
    group: tetraGroup(),
    table: new OrientationTable(),
  };
}

const models = new Map<TetraId, TetraModel>();
export function tetraModel(id: TetraId): TetraModel {
  let m = models.get(id);
  if (!m) models.set(id, (m = buildModel(TETRA_SPECS[id])));
  return m;
}

export const BEHIND = 1;
export const BEYOND = 2;
export const ACROSS = 3;
/** Where a piece turned by `m` lies against a plane. */
export function sideOf(piece: TetraPiece, m: Mat3, plane: Plane): number {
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
