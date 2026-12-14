import { type Plane, complement, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polygonArea, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot } from '../puzzle/vec';
import { halfSpace } from '../puzzle/planes';
import { OUTER_FACES, type OuterFace, SLIVER_MAX_STICKER_AREA, STORED_ARM, STORED_Z } from './config';
import { PRISM_BOUNDS, cutPlanes, outerFaceOf } from './geometry';
import { APOTHEM } from './config';

export interface HexSticker {
  readonly id: string;
  readonly face: OuterFace;
  readonly normal: Vec3;
  readonly verts: readonly Vec3[];
}

/** How many outer faces a piece touches. */
export type HexPieceKind = 'face' | 'edge' | 'corner';

export interface HexPiece {
  readonly id: number;
  readonly kind: HexPieceKind;
  readonly atom: ConvexPolyhedron;
  readonly centroid: Vec3;
  readonly volume: number;
  /** Vertices (rest pose) and the edges between them, for the exact straddle test. */
  readonly verts: readonly Vec3[];
  readonly edges: readonly (readonly [number, number])[];
  readonly stickers: readonly HexSticker[];
}

function splitConvex(
  poly: ConvexPolyhedron,
  plane: Plane,
): readonly [ConvexPolyhedron | null, ConvexPolyhedron | null] {
  let hasPos = false;
  let hasNeg = false;
  const eps = 1e-7;
  for (const v of poly.vertices) {
    const sd = signedDistance(plane, v);
    if (sd > eps) hasPos = true;
    else if (sd < -eps) hasNeg = true;
  }
  if (!hasPos) return [poly, null];
  if (!hasNeg) return [null, poly];
  const facePlanes = poly.faces.map((f) => f.plane);
  return [
    polyhedronFromPlanes([...facePlanes, plane], 1e-9),
    polyhedronFromPlanes([...facePlanes, complement(plane)], 1e-9),
  ];
}

/** Atoms in the bare arrangement (all cuts, no trimming): used by the tests and tools. */
export function arrangementAtoms(): ConvexPolyhedron[] {
  const base = polyhedronFromPlanes(PRISM_BOUNDS, 1e-9);
  if (!base) throw new Error('Failed to build the prism');
  let atoms: ConvexPolyhedron[] = [base];
  for (const plane of cutPlanes()) {
    const next: ConvexPolyhedron[] = [];
    for (const a of atoms) {
      const [x, y] = splitConvex(a, plane);
      if (x) next.push(x);
      if (y) next.push(y);
    }
    atoms = next;
  }
  // Stored cuts: only the pieces in the central arm of a side face are cut.
  for (const z of [STORED_Z, -STORED_Z]) {
    const plane = halfSpace([0, 0, 1], z);
    const next: ConvexPolyhedron[] = [];
    for (const a of atoms) {
      if (!inStoredArm(a)) {
        next.push(a);
        continue;
      }
      const [x, y] = splitConvex(a, plane);
      if (x) next.push(x);
      if (y) next.push(y);
    }
    atoms = next;
  }
  return atoms;
}

/** Atom touching a side face, within STORED_ARM of that face's centre line. */
function inStoredArm(a: ConvexPolyhedron): boolean {
  for (const pf of a.faces) {
    const n = pf.plane.n;
    if (Math.abs(n[2]) > 1e-6) continue;
    const face = outerFaceOf(n);
    if (!face || !face.startsWith('s')) continue;
    if (Math.abs(pf.plane.d - APOTHEM) > 1e-6) continue;
    const t: Vec3 = [-n[1], n[0], 0];
    return Math.abs(dot(a.centroid, t)) < STORED_ARM;
  }
  return false;
}

function outerFacesOf(poly: ConvexPolyhedron): { face: OuterFace; verts: Vec3[]; area: number }[] {
  const out: { face: OuterFace; verts: Vec3[]; area: number }[] = [];
  for (const pf of poly.faces) {
    const face = outerFaceOf(pf.plane.n);
    if (!face) continue;
    // an outer face must lie on the prism plane itself (not on a parallel cut plane)
    const bound = PRISM_BOUNDS[OUTER_FACES.indexOf(face)];
    if (Math.abs(pf.plane.d - bound.d) > 1e-6) continue;
    const verts = pf.verts.map((vi) => poly.vertices[vi]);
    out.push({ face, verts, area: polygonArea(verts, pf.plane.n) });
  }
  return out;
}

export interface RemovedSlivers {
  count: number;
  volume: number;
}
export const REMOVED_SLIVERS: RemovedSlivers = { count: 0, volume: 0 };
export let INTERIOR_ATOMS = 0;

function buildHexPieces(): readonly HexPiece[] {
  let atoms = arrangementAtoms();

  atoms = atoms.filter((a) => {
    const faces = outerFacesOf(a);
    if (faces.length > 0 && Math.max(...faces.map((f) => f.area)) < SLIVER_MAX_STICKER_AREA) {
      REMOVED_SLIVERS.count++;
      REMOVED_SLIVERS.volume += a.volume;
      return false;
    }
    return true;
  });

  // The core is hollow: keep only atoms that reach the outer surface.
  const surface = atoms.filter((a) => outerFacesOf(a).length > 0);
  INTERIOR_ATOMS = atoms.length - surface.length;

  const entries = surface.map((atom) => {
    const faces = outerFacesOf(atom);
    return { atom, faces };
  });

  // Deterministic order: top to bottom, then around the prism.
  entries.sort((a, b) => {
    const ca = a.atom.centroid;
    const cb = b.atom.centroid;
    if (Math.abs(ca[2] - cb[2]) > 1e-4) return cb[2] - ca[2];
    const aa = Math.atan2(ca[1], ca[0]);
    const ab = Math.atan2(cb[1], cb[0]);
    if (Math.abs(aa - ab) > 1e-4) return aa - ab;
    return Math.hypot(ca[0], ca[1]) - Math.hypot(cb[0], cb[1]);
  });

  return entries.map(({ atom, faces }, id) => {
    const verts = atom.vertices;
    const edgeKey = new Set<string>();
    const edges: [number, number][] = [];
    for (const f of atom.faces) {
      for (let i = 0; i < f.verts.length; i++) {
        const a = f.verts[i];
        const b = f.verts[(i + 1) % f.verts.length];
        const k = a < b ? `${a},${b}` : `${b},${a}`;
        if (edgeKey.has(k)) continue;
        edgeKey.add(k);
        edges.push([a, b]);
      }
    }
    const kind: HexPieceKind = faces.length >= 3 ? 'corner' : faces.length === 2 ? 'edge' : 'face';
    return {
      id,
      kind,
      atom,
      centroid: atom.centroid,
      volume: atom.volume,
      verts,
      edges,
      stickers: faces.map((f, i) => ({
        id: `${id}.${i}`,
        face: f.face,
        normal: PRISM_BOUNDS[OUTER_FACES.indexOf(f.face)].n,
        verts: f.verts,
      })),
    };
  });
}

export const HEX_PIECES: readonly HexPiece[] = buildHexPieces();
export const STICKER_COUNT = HEX_PIECES.reduce((s, p) => s + p.stickers.length, 0);

export function pieceDot(p: HexPiece, n: Vec3): number {
  return dot(p.centroid, n);
}
