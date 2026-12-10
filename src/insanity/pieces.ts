import { complement, type Plane } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, add, dot, length, scale } from '../puzzle/vec';
import { AXIS_ORDER, type AxisFaceId, type CubeFaceId, FACE_ORDER } from './config';
import { CUBE_FACE_NORMALS, CUBE_HALF_SPACES, CUT_PLANES } from './geometry';

export type InsanityPieceKind = 'corner' | 'long_edge' | 'short_edge' | 'center';

export interface InsanitySticker {
  readonly face: CubeFaceId;
  readonly normal: Vec3;
  readonly polyFaceIdx: number;
  readonly verts: readonly Vec3[];
}

export interface InsanityPiece {
  readonly id: number;
  readonly kind: InsanityPieceKind;
  /** Sign +1 (outside n·x >= d) or -1 (inside n·x <= d) for each of the 6 cut planes. */
  readonly signs: readonly (-1 | 1)[];
  /** Axes whose cap contains this piece at solved state. */
  readonly homeAxes: readonly AxisFaceId[];
  /** Human-readable slot tag (e.g. "F-corner", "UR-long", "U-center", "UF-edge"). */
  readonly slot: string;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly InsanitySticker[];
  readonly samples: readonly Vec3[];
  readonly radius: number;
}

export interface InsanityCore {
  readonly poly: ConvexPolyhedron;
}

function buildSamples(poly: ConvexPolyhedron): Vec3[] {
  const pts: Vec3[] = [];
  const pushUnique = (p: Vec3) => {
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      if (Math.abs(p[0] - q[0]) < 1e-5 && Math.abs(p[1] - q[1]) < 1e-5 && Math.abs(p[2] - q[2]) < 1e-5) return;
    }
    pts.push(p);
  };

  for (const v of poly.vertices) pushUnique(v);
  pushUnique(poly.centroid);

  for (const f of poly.faces) {
    let fc: Vec3 = [0, 0, 0];
    const m = f.verts.length;
    for (let i = 0; i < m; i++) {
      const a = poly.vertices[f.verts[i]];
      const b = poly.vertices[f.verts[(i + 1) % m]];
      fc = add(fc, a);
      pushUnique(scale(add(a, b), 0.5));
      pushUnique(add(scale(a, 0.5), scale(poly.centroid, 0.5)));
    }
    fc = scale(fc, 1 / m);
    pushUnique(fc);
    pushUnique(scale(add(fc, poly.centroid), 0.5));
  }
  return pts;
}

function extractStickers(poly: ConvexPolyhedron): InsanitySticker[] {
  const stickers: InsanitySticker[] = [];
  for (let i = 0; i < poly.faces.length; i++) {
    const f = poly.faces[i];
    if (Math.abs(f.plane.d - 1) > 1e-6) continue;
    for (const fid of FACE_ORDER) {
      const fn = CUBE_FACE_NORMALS[fid];
      if (dot(f.plane.n, fn) > 1 - 1e-6) {
        stickers.push({
          face: fid,
          normal: fn,
          polyFaceIdx: i,
          verts: f.verts.map((vi) => poly.vertices[vi]),
        });
        break;
      }
    }
  }
  return stickers;
}

function classifyPiece(stickers: readonly InsanitySticker[], homeAxes: readonly AxisFaceId[]): {
  kind: InsanityPieceKind;
  slot: string;
} {
  const faces = stickers.map((s) => s.face).join('');
  if (stickers.length === 4) return { kind: 'long_edge', slot: `${faces}-long` };
  if (stickers.length === 3) return { kind: 'corner', slot: `${faces}-corner` };
  if (homeAxes.length === 1) return { kind: 'center', slot: `${homeAxes[0]}-center` };
  return { kind: 'short_edge', slot: `${faces}-edge` };
}

function buildPuzzleParts(): { pieces: readonly InsanityPiece[]; core: InsanityCore } {
  const pieces: InsanityPiece[] = [];
  let core: InsanityCore | null = null;
  let id = 0;

  for (let mask = 0; mask < 64; mask++) {
    const signs: (-1 | 1)[] = [];
    const planes: Plane[] = [...CUBE_HALF_SPACES];
    for (let k = 0; k < 6; k++) {
      const s: -1 | 1 = (mask >> (5 - k)) & 1 ? 1 : -1;
      signs.push(s);
      planes.push(s === 1 ? complement(CUT_PLANES[k]) : CUT_PLANES[k]);
    }
    const poly = polyhedronFromPlanes(planes, 1e-6);
    if (!poly) continue;

    if (signs.every((s) => s === -1)) {
      core = { poly };
      continue;
    }

    const homeAxes = AXIS_ORDER.filter((_, k) => signs[k] === 1);
    const stickers = extractStickers(poly);
    const { kind, slot } = classifyPiece(stickers, homeAxes);
    const samples = buildSamples(poly);
    let radius = 0;
    for (const v of poly.vertices) {
      const d = length([v[0] - poly.centroid[0], v[1] - poly.centroid[1], v[2] - poly.centroid[2]]);
      if (d > radius) radius = d;
    }
    pieces.push({ id: id++, kind, signs, homeAxes, slot, poly, stickers, samples, radius });
  }

  if (!core) throw new Error('Pitcher Insanity Cube core polyhedron missing');
  if (pieces.length !== 17) {
    throw new Error(`Expected 17 moving pieces, got ${pieces.length}`);
  }
  return { pieces, core };
}

const BUILT = buildPuzzleParts();

/** The 17 moving pieces (2 corners, 3 long edges, 6 short edges, 6 centers). */
export const INSANITY_PIECES: readonly InsanityPiece[] = BUILT.pieces;

/** The stationary 5-vertex trigonal-bipyramid core whose equatorial tips touch (+1,0,+1), (0,+1,-1), (-1,-1,0). */
export const INSANITY_CORE: InsanityCore = BUILT.core;
