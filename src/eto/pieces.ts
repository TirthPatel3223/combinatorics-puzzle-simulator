import { OrientationTable } from '../curvy/orient';
import { type Plane, complement, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { IDENTITY3, type Mat3, type Vec3, axisAngleMat3, dot, mat3Equal, mat3Mul } from '../puzzle/vec';
import { CUT, EDGES, FACES, STRADDLE_TOL, UNIT_MM, VIEW_RADIUS, directionOf } from './config';

export interface EtoSticker {
  readonly face: number;
  readonly normal: Vec3;
  readonly verts: readonly Vec3[];
}

/**
 * corner: 4 stickers, a kite on each of the faces that meet there; wing: 2 small triangles across an edge;
 * flat: the long triangle beside a centre; centre: the big triangle in the middle of a face; edge: no sticker,
 * screwed to the core on its own axis, its tip just shows in the hole at the middle of the edge; core: the rest.
 */
export type PieceKind = 'corner' | 'wing' | 'flat' | 'centre' | 'edge' | 'core';
const KINDS: readonly PieceKind[] = ['corner', 'wing', 'flat', 'centre', 'edge', 'core'];

export interface EtoPiece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly atom: ConvexPolyhedron;
  readonly centroid: Vec3;
  /** Distance of the farthest corner from the centroid. */
  readonly radius: number;
  readonly stickers: readonly EtoSticker[];
  /** Outward normals of its cut faces, all at the cuts' distance from the centre. */
  readonly cuts: readonly Vec3[];
  /** Directions of its edges, each once: with the face normals, all that a collision test needs. */
  readonly edgeDirs: readonly Vec3[];
  /** For an edge piece, the grip it is screwed to; otherwise -1. */
  readonly anchor: number;
}

/** One of the twelve edges that turn. */
export interface Grip {
  readonly index: number;
  readonly id: string;
  readonly normal: Vec3;
}

export interface EtoModel {
  /** Model units per unit of config.ts's planes, and per millimetre. */
  readonly k: number;
  readonly mm: number;
  /** Distance of the cuts from the centre. */
  readonly cut: number;
  readonly faces: readonly Plane[];
  /** Pieces with stickers first (`surface` of them), then the 12 edge pieces, then the core. */
  readonly pieces: readonly EtoPiece[];
  readonly surface: number;
  readonly stickerCount: number;
  readonly grips: readonly Grip[];
  readonly gripById: ReadonlyMap<string, Grip>;
  /** The 24 rotations that carry the solved shape onto itself. */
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

function cubeRotations(): Mat3[] {
  const quarter = [axisAngleMat3([1, 0, 0], Math.PI / 2), axisAngleMat3([0, 1, 0], Math.PI / 2)];
  const all: Mat3[] = [IDENTITY3];
  for (let i = 0; i < all.length; i++) {
    for (const q of quarter) {
      const m = mat3Mul(q, all[i]).map((x) => Math.round(x) + 0) as unknown as Mat3;
      if (!all.some((e) => mat3Equal(e, m))) all.push(m);
    }
  }
  return all;
}

function edgeDirections(p: ConvexPolyhedron): Vec3[] {
  const out: Vec3[] = [];
  for (const f of p.faces) {
    f.verts.forEach((a, i) => {
      const [v, w] = [p.vertices[a], p.vertices[f.verts[(i + 1) % f.verts.length]]];
      const l = Math.hypot(w[0] - v[0], w[1] - v[1], w[2] - v[2]);
      const d: Vec3 = [(w[0] - v[0]) / l, (w[1] - v[1]) / l, (w[2] - v[2]) / l];
      if (!out.some((e) => Math.abs(dot(e, d)) > 1 - 1e-9)) out.push(d);
    });
  }
  return out;
}

/** `cut` is only given by the photo layover, for a deliberately wrong model. */
export function buildModel(cut = CUT): EtoModel {
  const k = VIEW_RADIUS;
  const plane = (n: Vec3, d: number): Plane => {
    const h = halfSpace(n, d);
    return { n: h.n, d: h.d * k };
  };
  const faces = FACES.map((f) => plane(f.n, 1));
  const cutPlanes = EDGES.map((e) => plane(directionOf(e), cut));
  let cells = [polyhedronFromPlanes(faces)!];
  for (const c of cutPlanes) cells = cells.flatMap((p) => split(p, c));

  const made = cells.map((atom) => {
    const stickers: EtoSticker[] = [];
    const cuts: Vec3[] = [];
    for (const f of atom.faces) {
      const face = faces.findIndex((p) => Math.abs(p.d - f.plane.d) < 1e-6 && dot(p.n, f.plane.n) > 1 - 1e-7);
      if (face >= 0) stickers.push({ face, normal: faces[face].n, verts: f.verts.map((i) => atom.vertices[i]) });
      else cuts.push(f.plane.d >= 0 ? f.plane.n : complement(f.plane).n);
    }
    const c = atom.centroid;
    const caps = cutPlanes.flatMap((p, i) => (signedDistance(p, c) > 0 ? [i] : []));
    let kind: PieceKind;
    if (stickers.length === 4) kind = 'corner';
    else if (stickers.length === 2) kind = 'wing';
    else if (stickers.length === 1) kind = caps.length === 3 ? 'centre' : 'flat';
    else kind = caps.length ? 'edge' : 'core';
    const radius = Math.max(...atom.vertices.map((v) => Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2])));
    return { kind, atom, centroid: c, radius, stickers, cuts, edgeDirs: edgeDirections(atom), anchor: kind === 'edge' ? caps[0] : -1 };
  });
  const order = (a: Vec3, b: Vec3) => {
    for (const i of [1, 2, 0]) if (Math.abs(a[i] - b[i]) > 1e-6) return b[i] - a[i];
    return 0;
  };
  const pieces = made
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || order(a.centroid, b.centroid))
    .map((p, id): EtoPiece => ({ id, ...p }));
  const grips = EDGES.map((id, index): Grip => ({ index, id, normal: cutPlanes[index].n }));
  const outside = pieces.filter((p) => p.stickers.length);
  return {
    k,
    mm: k / UNIT_MM,
    cut: cutPlanes[0].d,
    faces,
    pieces,
    surface: outside.length,
    stickerCount: outside.reduce((s, p) => s + p.stickers.length, 0),
    grips,
    gripById: new Map(grips.map((g) => [g.id, g])),
    group: cubeRotations(),
    table: new OrientationTable(),
  };
}

let model: EtoModel | null = null;
export const etoModel = (): EtoModel => (model ??= buildModel());

export const BELOW = 1;
export const ABOVE = 2;
export const ACROSS = 3;
/** Where a piece turned by `m` lies against the cut of a grip. */
export function sideOf(piece: EtoPiece, m: Mat3, n: Vec3, d: number): number {
  // n . (m v) = (m^T n) . v
  const [x, y, z] = n;
  const a = m[0] * x + m[3] * y + m[6] * z;
  const b = m[1] * x + m[4] * y + m[7] * z;
  const c = m[2] * x + m[5] * y + m[8] * z;
  let lo = false;
  let hi = false;
  for (const v of piece.atom.vertices) {
    const s = a * v[0] + b * v[1] + c * v[2] - d;
    if (s > STRADDLE_TOL) hi = true;
    else if (s < -STRADDLE_TOL) lo = true;
  }
  return hi && lo ? ACROSS : hi ? ABOVE : BELOW;
}

