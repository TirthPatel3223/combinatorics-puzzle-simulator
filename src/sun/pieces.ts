import { halfSpace, type Plane } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, add, dot, length, scale, sub } from '../puzzle/vec';
import { CUT_C, CUT_D1, FACE_ORDER, type FaceId, type SunVariantId } from './config';
import { EDGES, FACES, diagHalfSpace } from './geometry';

export type SunPieceKind =
  | 'corner'
  | 'center_oct'
  | 'center_tri'
  | 'outer_tri'
  | 'kite'
  | 'big_wedge'
  | 'small_kite'
  | 'inner_tri';

export interface PieceSticker {
  readonly face: FaceId;
  /** Outward face normal in solved home coordinates. */
  readonly normal: Vec3;
  /** Polyhedron face index matching `poly.faces[polyFaceIdx]`. */
  readonly polyFaceIdx: number;
  /** Convex CCW polygon vertices on the cube exterior face `n·x = 1`. */
  readonly verts: readonly Vec3[];
}

export interface SunPiece {
  readonly id: number;
  readonly kind: SunPieceKind;
  readonly planes: readonly Plane[];
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly PieceSticker[];
  /** Dense vertices + midpoints + face/interior samples in solved home coordinates for fast collision checks. */
  readonly samples: readonly Vec3[];
  /** Bounding sphere radius around `poly.centroid`. */
  readonly radius: number;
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

function extractStickers(poly: ConvexPolyhedron): PieceSticker[] {
  const stickers: PieceSticker[] = [];
  for (let i = 0; i < poly.faces.length; i++) {
    const f = poly.faces[i];
    if (Math.abs(f.plane.d - 1) > 1e-6) continue;
    for (const fid of FACE_ORDER) {
      const fn = FACES[fid].normal;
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

function makePiece(id: number, kind: SunPieceKind, planes: readonly Plane[]): SunPiece {
  const poly = polyhedronFromPlanes(planes, 1e-8);
  if (!poly) throw new Error(`Degenerate Sun Cube piece ${id} (${kind})`);
  const stickers = extractStickers(poly);
  const samples = buildSamples(poly);
  let radius = 0;
  for (const v of poly.vertices) {
    const d = length([v[0] - poly.centroid[0], v[1] - poly.centroid[1], v[2] - poly.centroid[2]]);
    if (d > radius) radius = d;
  }
  return {
    id,
    kind,
    planes: poly.planes,
    poly,
    stickers,
    samples,
    radius,
  };
}

/**
 * Generate all convex polyhedral pieces of the solved mf8 Sun Cube:
 * - `'standard'`: 122 pieces (25 stickers/face = 150 stickers total)
 * - `'bandaged'`: 98 pieces (21 stickers/face = 126 stickers total)
 */
export function buildSunPieces(variant: SunVariantId): SunPiece[] {
  const d1 = CUT_D1;
  const c = CUT_C;
  const pieces: SunPiece[] = [];
  const push = (kind: SunPieceKind, planes: readonly Plane[]) => {
    pieces.push(makePiece(pieces.length, kind, planes));
  };

  // 1. 8 Corners (3-colored)
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        push('corner', [
          halfSpace([sx, 0, 0], 1),
          halfSpace([-sx, 0, 0], -d1),
          halfSpace([0, sy, 0], 1),
          halfSpace([0, -sy, 0], -d1),
          halfSpace([0, 0, sz], 1),
          halfSpace([0, 0, -sz], -d1),
        ]);
      }
    }
  }

  // 2. 6 Center Octagons + 24 Diagonal Center Triangles (1-colored)
  for (const fid of FACE_ORDER) {
    const { u, w, normal: n } = FACES[fid];
    const base: Plane[] = [
      halfSpace(n, 1),
      halfSpace(scale(n, -1), -d1),
      halfSpace(u, d1),
      halfSpace(scale(u, -1), d1),
      halfSpace(w, d1),
      halfSpace(scale(w, -1), d1),
    ];

    push('center_oct', [
      ...base,
      diagHalfSpace(u, 1, w, 1, c),
      diagHalfSpace(u, -1, w, -1, c),
      diagHalfSpace(u, 1, w, -1, c),
      diagHalfSpace(u, -1, w, 1, c),
    ]);

    for (const su of [-1, 1] as const) {
      for (const sw of [-1, 1] as const) {
        const diagTan = scale(sub(scale(u, su), scale(w, sw)), Math.SQRT1_2);
        push('center_tri', [
          ...base,
          diagHalfSpace(u, -su, w, -sw, -c),
          halfSpace(add(scale(n, -1), diagTan), -c),
          halfSpace(add(scale(n, -1), scale(diagTan, -1)), -c),
        ]);
      }
    }
  }

  // 3. 12 Edges
  for (const { n1, n2, t } of EDGES) {
    const edgeFrame: Plane[] = [
      halfSpace(n1, 1),
      halfSpace(scale(n1, -1), -d1),
      halfSpace(n2, 1),
      halfSpace(scale(n2, -1), -d1),
      halfSpace(t, d1),
      halfSpace(scale(t, -1), d1),
    ];

    if (variant === 'standard') {
      // 3a. 1 Outer X-Triangle per edge (2-colored)
      push('outer_tri', [
        ...edgeFrame,
        diagHalfSpace(n1, -1, t, 1, -c),
        diagHalfSpace(n1, -1, t, -1, -c),
        diagHalfSpace(n2, -1, t, 1, -c),
        diagHalfSpace(n2, -1, t, -1, -c),
      ]);
    } else {
      // 3a'. Bandaged: outer_tri + left kite pair merged across `b + t = c` (`t <= 0` half);
      // only `b - t = c` survives (`n1 - t >= c` and `n2 - t >= c`).
      push('big_wedge', [
        ...edgeFrame,
        diagHalfSpace(n1, -1, t, 1, -c),
        diagHalfSpace(n2, -1, t, 1, -c),
      ]);
    }

    // 3b & 3c. Kites + Inner Orthogonal Triangles on each of the two adjacent faces
    for (const [na, nb] of [
      [n1, n2],
      [n2, n1],
    ] as const) {
      const kiteSigns = variant === 'standard' ? ([-1, 1] as const) : ([1] as const);
      for (const st of kiteSigns) {
        // `st = -1`: Left kite (t <= 0, |t| = -t); `st = +1`: Right kite (t >= 0, |t| = +t).
        push(variant === 'standard' ? 'kite' : 'small_kite', [
          halfSpace(na, 1),
          halfSpace(scale(na, -1), -d1),
          halfSpace(nb, 1),
          halfSpace(scale(nb, -1), -d1),
          halfSpace(scale(t, -st), 0),
          halfSpace(scale(t, st), d1),
          diagHalfSpace(na, -1, t, st, -c),
          diagHalfSpace(nb, 1, t, -st, c),
          diagHalfSpace(nb, -1, t, -st, -c),
        ]);
      }

      // Inner Orthogonal Triangle: a - |t| >= C, b + |t| <= C
      push('inner_tri', [
        halfSpace(na, 1),
        halfSpace(scale(na, -1), -d1),
        halfSpace(nb, 1),
        halfSpace(scale(nb, -1), -d1),
        halfSpace(t, d1),
        halfSpace(scale(t, -1), d1),
        diagHalfSpace(na, -1, t, -1, -c),
        diagHalfSpace(na, -1, t, 1, -c),
        diagHalfSpace(nb, 1, t, 1, c),
        diagHalfSpace(nb, 1, t, -1, c),
      ]);
    }
  }

  return pieces;
}

export const SUN_PIECES_BY_VARIANT: Readonly<Record<SunVariantId, readonly SunPiece[]>> = {
  standard: buildSunPieces('standard'),
  bandaged: buildSunPieces('bandaged'),
};
