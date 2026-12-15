import { type Plane, complement, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, add, cross, dot, length, scale, sub } from '../puzzle/vec';
import {
  CENTER_X_OFFSET,
  CENTER_X_SLOPE,
  CUT_CROSS,
  CUT_D,
  EDGE_LINE,
  EDGE_ORDER,
  FACE_ORDER,
  type FaceId,
  QUANTUM_VARIANTS,
  type QuantumVariant,
  SLIVER_MAX_VOLUME,
} from './config';
import { CUBE_BOUNDS, EDGES, FACES, faceFrame } from './geometry';

export type StickerKind =
  | 'corner'
  | 'x_wing'
  | 'x_outer'
  | 'x_inner'
  | 'thin_bar'
  | 'mid_bar'
  | 'small_tri'
  | 'trapezoid'
  | 'cent_pent'
  | 'cent_tri'
  /** V1 / V2 / V3 / V4 variants: whole face centre cap (no Central X) */
  | 'center_cap'
  /** Chiral (V1, V3) outer pattern: thin bar, triangle and big piece of the X-edge row, and the two pieces of a mid column. */
  | 'x_thin'
  | 'x_tri'
  | 'x_big'
  | 'col_up'
  | 'col_low';

export type PieceKind = StickerKind | 'internal';

export interface PieceSticker {
  readonly id: string;
  readonly face: FaceId;
  readonly kind: StickerKind;
  readonly normal: Vec3;
  readonly verts: readonly Vec3[];
}

export interface QuantumPiece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly surface: boolean;
  readonly atoms: readonly ConvexPolyhedron[];
  readonly centroid: Vec3;
  readonly volume: number;
  readonly samples: readonly Vec3[];
  readonly stickers: readonly PieceSticker[];
}

function splitConvex(poly: ConvexPolyhedron, plane: Plane): readonly [ConvexPolyhedron | null, ConvexPolyhedron | null] {
  let hasPos = false;
  let hasNeg = false;
  const eps = 1e-7;
  for (const v of poly.vertices) {
    const sd = signedDistance(plane, v);
    if (sd > eps) hasPos = true;
    else if (sd < -eps) hasNeg = true;
  }
  if (!hasPos) return [poly, null]; // all <= 0
  if (!hasNeg) return [null, poly]; // all >= 0

  const facePlanes = poly.faces.map((f) => f.plane);
  const neg = polyhedronFromPlanes([...facePlanes, plane], 1e-7);
  const pos = polyhedronFromPlanes([...facePlanes, complement(plane)], 1e-7);
  return [neg, pos];
}

function dedupPoints(pts: readonly Vec3[], eps = 1e-5): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pts) {
    if (!out.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < eps)) {
      out.push(p);
    }
  }
  return out;
}

/** 2D Andrew's monotone chain convex hull returning strictly non-collinear CCW boundary points. */
function convexHull2D(pts: readonly { p: Vec3; x: number; y: number }[]): Vec3[] {
  const sorted = pts
    .slice()
    .sort((a, b) => (Math.abs(a.x - b.x) > 1e-6 ? a.x - b.x : a.y - b.y));
  const uniq: typeof sorted = [];
  for (const item of sorted) {
    const prev = uniq[uniq.length - 1];
    if (!prev || Math.hypot(item.x - prev.x, item.y - prev.y) > 1e-5) {
      uniq.push(item);
    }
  }
  const cross2 = (o: (typeof uniq)[0], a: (typeof uniq)[0], b: (typeof uniq)[0]) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  if (uniq.length === 3) {
    if (cross2(uniq[0], uniq[1], uniq[2]) < 0) {
      return [uniq[0].p, uniq[2].p, uniq[1].p];
    }
    return uniq.map((q) => q.p);
  }
  if (uniq.length < 3) return uniq.map((q) => q.p);

  const lower: typeof uniq = [];
  for (const p of uniq) {
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-6) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: typeof uniq = [];
  for (let i = uniq.length - 1; i >= 0; i--) {
    const p = uniq[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-6) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper].map((q) => q.p);
}

function classifyFaceSticker(
  p: Vec3,
  face: FaceId,
  variant: QuantumVariant,
): { readonly label: string; readonly kind: StickerKind } {
  const info = QUANTUM_VARIANTS[variant];
  const frame = faceFrame(face, variant);
  const u = dot(p, frame.lat);
  const v = dot(p, frame.row);
  if (info.outer === 'chiral') {
    const outer = classifyChiralOuter(u, v, face);
    if (outer) return outer;
  } else {
    const outer = classifySymmetricOuter(u, v, face);
    if (outer) return outer;
  }
  // Face centre: the cap `|lat| < CUT_D, |row| < CUT_CROSS`.
  if (!info.centralX) return { label: `${face}_C_cap`, kind: 'center_cap' };
  const au = Math.abs(u);
  const dv = v - CENTER_X_OFFSET;
  if (au > CENTER_X_SLOPE * Math.abs(dv)) {
    return { label: `${face}_C_${u > 0 ? 'Lp' : 'Lm'}_pent`, kind: 'cent_pent' };
  }
  return { label: `${face}_C_${dv > 0 ? 'Vp' : 'Vm'}_tri`, kind: 'cent_tri' };
}

/** V2 / V4 outer cells (every cell outside the centre cap). `null` for the cap. */
function classifySymmetricOuter(
  u: number,
  v: number,
  face: FaceId,
): { readonly label: string; readonly kind: StickerKind } | null {
  const au = Math.abs(u);
  const av = Math.abs(v);
  if (av > CUT_D) {
    const row = v > 0 ? 'Rp' : 'Rm';
    if (au > CUT_D) return { label: `${face}_${row}_${u > 0 ? 'Lp' : 'Lm'}_corner`, kind: 'corner' };
    if (au + av < EDGE_LINE) return { label: `${face}_${row}_x_inner`, kind: 'x_inner' };
    if (u + av > EDGE_LINE && -u + av > EDGE_LINE) {
      return { label: `${face}_${row}_x_outer`, kind: 'x_outer' };
    }
    return { label: `${face}_${row}_x_wing${u > 0 ? 'p' : 'm'}`, kind: 'x_wing' };
  }
  if (av > CUT_CROSS) {
    const row = v > 0 ? 'Mp' : 'Mm';
    if (au > CUT_D) return { label: `${face}_${row}_${u > 0 ? 'Lp' : 'Lm'}_thin`, kind: 'thin_bar' };
    if (au + av < EDGE_LINE) return { label: `${face}_${row}_trap`, kind: 'trapezoid' };
    return { label: `${face}_${row}_${u > 0 ? 'Lp' : 'Lm'}_smalltri`, kind: 'small_tri' };
  }
  if (au > CUT_D) return { label: `${face}_C_${u > 0 ? 'Lp' : 'Lm'}_midbar`, kind: 'mid_bar' };
  return null;
}

/**
 * V1 / V3 outer cells (every cell outside the centre cap), read from the face-on photo of the real
 * puzzle. The pattern is unchanged by a half turn of the face, so it is described for the cells above
 * the centre (`h = 'T'`) and mirrored through the centre for the others (`h = 'B'`).
 *
 * Only one of the two diagonals survives in the X-edge rows and the side columns:
 * - X-edge row (`row > CUT_D`): the corners, a thin bar at `lat < -CUT_CROSS`, the triangle under the
 *   diagonal `lat + row = EDGE_LINE` and the big piece above it (which absorbs the other side's bar).
 * - Thin rows (`CUT_CROSS < row < CUT_D`): the thin bar at `lat < -CUT_D` stays apart, the one at
 *   `lat > CUT_D` is joined to the part of the side column above the same diagonal; trapezoid and the two
 *   small triangles as on V4.
 */
function classifyChiralOuter(
  u: number,
  v: number,
  face: FaceId,
): { readonly label: string; readonly kind: StickerKind } | null {
  const av = Math.abs(v);
  const au = Math.abs(u);
  if (av <= CUT_CROSS) {
    if (au <= CUT_D) return null; // centre cap
    // Side column beside the cap, cut by the diagonal `lat + row = EDGE_LINE` (mirrored on the left).
    const h = u > 0 ? 'T' : 'B';
    const above = au + (u > 0 ? v : -v) > EDGE_LINE;
    return above
      ? { label: `${face}_${h}_colup`, kind: 'col_up' }
      : { label: `${face}_${h}_collow`, kind: 'col_low' };
  }
  // Fold the lower half onto the upper half through the centre (half turn of the face).
  const h = v > 0 ? 'T' : 'B';
  const x = v > 0 ? u : -u;
  const y = av;
  if (y > CUT_D) {
    if (au > CUT_D) {
      return { label: `${face}_${v > 0 ? 'Rp' : 'Rm'}_${u > 0 ? 'Lp' : 'Lm'}_corner`, kind: 'corner' };
    }
    if (x < -CUT_CROSS) return { label: `${face}_${h}_xthin`, kind: 'x_thin' };
    if (x + y < EDGE_LINE) return { label: `${face}_${h}_xtri`, kind: 'x_tri' };
    return { label: `${face}_${h}_xbig`, kind: 'x_big' };
  }
  if (x < -CUT_D) return { label: `${face}_${h}_thin_apart`, kind: 'thin_bar' };
  if (x > CUT_D) return { label: `${face}_${h}_colup`, kind: 'col_up' };
  if (Math.abs(x) + y < EDGE_LINE) return { label: `${face}_${h}_trap`, kind: 'trapezoid' };
  return { label: `${face}_${h}_${x > 0 ? 'Lp' : 'Lm'}_smalltri`, kind: 'small_tri' };
}

/** An atom on the cube surface that is only a cutting sliver (see `SLIVER_MAX_VOLUME`). */
function isSurfaceSliver(poly: ConvexPolyhedron): boolean {
  return poly.volume < SLIVER_MAX_VOLUME && poly.faces.some((f) => Math.abs(f.plane.d - 1) < 1e-5);
}

/** Totals of the trimmed slivers, so the cube's volume and area invariants can account for them. */
export interface RemovedSlivers {
  count: number;
  volume: number;
  area: number;
}

/** Everything built for one variant: its pieces, the outer ones, the sticker count and the trimmed slivers. */
export interface PieceSet {
  readonly variant: QuantumVariant;
  readonly pieces: readonly QuantumPiece[];
  readonly surface: readonly QuantumPiece[];
  readonly stickerCount: number;
  readonly removedSlivers: Readonly<RemovedSlivers>;
}

function buildQuantumPieces(variant: QuantumVariant): PieceSet {
  const REMOVED_SLIVERS: RemovedSlivers = { count: 0, volume: 0, area: 0 };
  const hasCentralX = QUANTUM_VARIANTS[variant].centralX;
  const baseCube = polyhedronFromPlanes(CUBE_BOUNDS, 1e-7);
  if (!baseCube) throw new Error('Failed to build base cube');

  let atoms: ConvexPolyhedron[] = [baseCube];
  const baseCutPlanes: Plane[] = [
    ...FACE_ORDER.map((f) => halfSpace(FACES[f].normal, CUT_D)),
    ...EDGE_ORDER.map((e) => halfSpace(EDGES[e].normal, CUT_D)),
  ];

  for (const plane of baseCutPlanes) {
    const next: ConvexPolyhedron[] = [];
    for (const poly of atoms) {
      const [a, b] = splitConvex(poly, plane);
      if (a) next.push(a);
      if (b) next.push(b);
    }
    atoms = next;
  }

  // Split each face's center cap into the 4 Central X pieces (2 Pentagons + 2 Triangles) using the
  // exact tilted planes `±(1/√2)·lat + (1/2)·row + (1/2)·normal = CUT_D`. These are the pullbacks of
  // the adjacent face cut planes under a 90° edge turn, so isolating a center into an adjacent layer
  // aligns its Central-X seams with real turn cuts and allows all 4 center pieces to split apart.
  for (const f of hasCentralX ? FACE_ORDER : []) {
    const info = FACES[f];
    const frame = faceFrame(f, variant);
    for (const sgn of [1, -1] as const) {
      const n = add(
        scale(frame.lat, sgn * Math.SQRT1_2),
        add(scale(frame.row, 0.5), scale(info.normal, 0.5)),
      );
      const plane = halfSpace(n, CUT_D);
      const next: ConvexPolyhedron[] = [];
      for (const poly of atoms) {
        const c = poly.centroid;
        const inCap =
          dot(c, info.normal) - Math.abs(dot(c, frame.row)) > EDGE_LINE &&
          Math.abs(dot(c, frame.lat)) < CUT_D;
        if (inCap) {
          const [a, b] = splitConvex(poly, plane);
          if (a) next.push(a);
          if (b) next.push(b);
        } else {
          next.push(poly);
        }
      }
      atoms = next;
    }
  }

  // Trim the cutting slivers before gluing, so no piece, sticker or clearance sample ever includes them.
  atoms = atoms.filter((poly) => {
    if (!isSurfaceSliver(poly)) return true;
    REMOVED_SLIVERS.count++;
    REMOVED_SLIVERS.volume += poly.volume;
    for (const pf of poly.faces) {
      if (Math.abs(pf.plane.d - 1) > 1e-5) continue;
      const v = pf.verts.map((vi) => poly.vertices[vi]);
      for (let i = 1; i + 1 < v.length; i++) {
        REMOVED_SLIVERS.area += length(cross(sub(v[i], v[0]), sub(v[i + 1], v[0]))) / 2;
      }
    }
    return false;
  });

  interface SurfaceSubFace {
    atomIdx: number;
    face: FaceId;
    label: string;
    kind: StickerKind;
    verts: Vec3[];
  }

  const stickerGroups = new Map<string, SurfaceSubFace[]>();
  for (let atomIdx = 0; atomIdx < atoms.length; atomIdx++) {
    const poly = atoms[atomIdx];
    for (const pf of poly.faces) {
      if (Math.abs(pf.plane.d - 1) > 1e-5) continue;
      let faceId: FaceId | null = null;
      for (const f of FACE_ORDER) {
        if (dot(pf.plane.n, FACES[f].normal) > 0.999) {
          faceId = f;
          break;
        }
      }
      if (!faceId) continue;
      const verts = pf.verts.map((vi) => poly.vertices[vi]);
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const v of verts) {
        cx += v[0];
        cy += v[1];
        cz += v[2];
      }
      const cen: Vec3 = [cx / verts.length, cy / verts.length, cz / verts.length];
      const { label, kind } = classifyFaceSticker(cen, faceId, variant);
      const list = stickerGroups.get(label) ?? [];
      list.push({ atomIdx, face: faceId, label, kind, verts });
      stickerGroups.set(label, list);
    }
  }

  // Union-Find gluing atoms that share the same physical surface sticker.
  const parent = atoms.map((_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (const list of stickerGroups.values()) {
    for (let i = 1; i < list.length; i++) {
      union(list[0].atomIdx, list[i].atomIdx);
    }
  }

  const clusterAtoms = new Map<number, number[]>();
  for (let i = 0; i < atoms.length; i++) {
    const r = find(i);
    const arr = clusterAtoms.get(r) ?? [];
    arr.push(i);
    clusterAtoms.set(r, arr);
  }

  const clusterStickers = new Map<number, PieceSticker[]>();
  for (const [label, subs] of stickerGroups) {
    const cid = find(subs[0].atomIdx);
    const fInfo = FACES[subs[0].face];
    const pts2D: { p: Vec3; x: number; y: number }[] = [];
    for (const s of subs) {
      for (const v of s.verts) {
        pts2D.push({ p: v, x: dot(v, fInfo.u), y: dot(v, fInfo.w) });
      }
    }
    const hull = convexHull2D(pts2D);
    const list = clusterStickers.get(cid) ?? [];
    list.push({
      id: label,
      face: subs[0].face,
      kind: subs[0].kind,
      normal: fInfo.normal,
      verts: hull,
    });
    clusterStickers.set(cid, list);
  }

  const kindPriority: readonly StickerKind[] = [
    'corner',
    'mid_bar',
    'thin_bar',
    'x_wing',
    'x_outer',
    'x_inner',
    'trapezoid',
    'small_tri',
    'cent_pent',
    'cent_tri',
    'x_thin',
    'x_tri',
    'x_big',
    'col_up',
    'col_low',
    'center_cap',
  ];

  // Deterministic ordering: surface pieces first, sorted by face/centroid, then internal atoms.
  const entries = Array.from(clusterAtoms.entries()).map(([cid, aIdx]) => {
    const subPolys = aIdx.map((i) => atoms[i]);
    const stickers = clusterStickers.get(cid) ?? [];
    const surface = stickers.length > 0;
    let volume = 0;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    const rawPts: Vec3[] = [];
    for (const sp of subPolys) {
      volume += sp.volume;
      cx += sp.volume * sp.centroid[0];
      cy += sp.volume * sp.centroid[1];
      cz += sp.volume * sp.centroid[2];
      rawPts.push(...sp.vertices, sp.centroid);
    }
    const centroid: Vec3 = [cx / volume, cy / volume, cz / volume];
    let kind: PieceKind = 'internal';
    if (surface) {
      for (const kp of kindPriority) {
        if (stickers.some((s) => s.kind === kp)) {
          kind = kp;
          break;
        }
      }
    }
    return { surface, kind, subPolys, centroid, volume, samples: dedupPoints(rawPts), stickers };
  });

  entries.sort((a, b) => {
    if (a.surface !== b.surface) return a.surface ? -1 : 1;
    const ka = a.centroid;
    const kb = b.centroid;
    if (Math.abs(ka[2] - kb[2]) > 1e-4) return kb[2] - ka[2];
    if (Math.abs(ka[1] - kb[1]) > 1e-4) return kb[1] - ka[1];
    return ka[0] - kb[0];
  });

  const pieces: readonly QuantumPiece[] = entries.map((e, id) => ({
    id,
    kind: e.kind,
    surface: e.surface,
    atoms: e.subPolys,
    centroid: e.centroid,
    volume: e.volume,
    samples: e.samples,
    stickers: e.stickers,
  }));
  return {
    variant,
    pieces,
    surface: pieces.filter((p) => p.surface),
    stickerCount: pieces.reduce((n, p) => n + p.stickers.length, 0),
    removedSlivers: REMOVED_SLIVERS,
  };
}

const PIECE_SETS = new Map<QuantumVariant, PieceSet>();

/** Pieces of a variant, built on first use and shared afterwards. */
export function getPieceSet(variant: QuantumVariant): PieceSet {
  let set = PIECE_SETS.get(variant);
  if (!set) {
    set = buildQuantumPieces(variant);
    PIECE_SETS.set(variant, set);
  }
  return set;
}

const V4 = getPieceSet('v4');
export const QUANTUM_PIECES: readonly QuantumPiece[] = V4.pieces;
export const SURFACE_PIECES: readonly QuantumPiece[] = V4.surface;
export const ALL_STICKER_COUNT = V4.stickerCount;
export const REMOVED_SLIVERS: Readonly<RemovedSlivers> = V4.removedSlivers;
