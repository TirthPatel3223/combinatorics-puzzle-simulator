import { type Plane, complement, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polygonArea, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, scale } from '../puzzle/vec';
import { CUT_B, OUTER_FACES, type OuterFace, SLIVER_MAX_STICKER_AREA } from './config';
import { PRISM_BOUNDS, cutPlanes, outerFaceOf, storedPlanesForSide } from './geometry';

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
  /** Unit normals n of this piece's cut planes normalized so the plane is n . x = +CUT_B. */
  readonly cutNormals: readonly Vec3[];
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

/**
 * Atoms in the arrangement:
 *  1. Start from the regular hexagonal prism (circumradius 1, height sqrt(3)) and cut by the 12
 *     primary dipyramid planes B1..B12 (tilt +-atan(1/2), offset CUT_B).
 *  2. Discard purely interior cells (the real puzzle has a hollow void core).
 *  3. Apply the tilted stored-cut planes (tilt +-atan(2), offset CUT_B) to the 5 single-sticker
 *     interior pieces of each side face (central diamond and 4 diagonal bands). The 12 big corner
 *     pieces and 24 tiny edge triangles are untouched, matching the real puzzle's 25 stickers per
 *     side face and 43 per end face.
 */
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

  // Apply stored cuts to the inner 1-sticker pieces of each side face.
  const out: ConvexPolyhedron[] = [];
  for (const a of atoms) {
    const faces = outerFacesOf(a);
    if (faces.length === 1 && faces[0].face.startsWith('s')) {
      const az = Number(faces[0].face.slice(1));
      let cur: ConvexPolyhedron[] = [a];
      for (const plane of storedPlanesForSide(az)) {
        const next: ConvexPolyhedron[] = [];
        for (const q of cur) {
          const [x, y] = splitConvex(q, plane);
          if (x) next.push(x);
          if (y) next.push(y);
        }
        cur = next;
      }
      for (const q of cur) out.push(q);
    } else {
      out.push(a);
    }
  }
  return out;
}

export interface RemovedSlivers {
  count: number;
  volume: number;
}
export const REMOVED_SLIVERS: RemovedSlivers = { count: 0, volume: 0 };
export let INTERIOR_ATOMS = 0;

function extractCutNormals(atom: ConvexPolyhedron): Vec3[] {
  const out: Vec3[] = [];
  for (const f of atom.faces) {
    if (Math.abs(Math.abs(f.plane.d) - CUT_B) > 1e-4) continue;
    const n: Vec3 = f.plane.d > 0 ? f.plane.n : scale(f.plane.n, -1);
    if (!out.some((e) => Math.hypot(e[0] - n[0], e[1] - n[1], e[2] - n[2]) < 1e-5)) {
      out.push(n);
    }
  }
  return out;
}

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
      cutNormals: extractCutNormals(atom),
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
