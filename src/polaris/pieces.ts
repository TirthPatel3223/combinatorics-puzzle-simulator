import { type Mat3, type Vec3, mat3Mul } from '../puzzle/vec';
import { type FaceId, FACE_IDS, PATTERN } from './config';
import { CORNERS, type CornerDef, FACE_NORMAL, ORIENTATION_TABLE } from './geometry';

/**
 * The 38 moving pieces of the MFJS MeiLong Polaris Cube:
 *   - 6 Star Centers (shape 0): one per face, 1 visible color.
 *   - 8 Corners (shape 1): one per vertex, 3 visible colors (ordered in home frame as +x, +y, +z -> R, U, F).
 *   - 24 Edge Triangles (shape 2): 3 around each corner (on each edge meeting at that corner), 2 visible colors.
 *
 * Every piece of a given kind is a rigid rotation `home` (from the 24-element cube rotation group O)
 * of a single prototype shape:
 *   - Prototype Center (shape 0): on the +z (F) face.
 *   - Prototype Corner (shape 1): at UFR (+1, +1, +1).
 *   - Prototype Edge (shape 2): at UFR's yz edge (along the U-F edge x in [0, 0.4], y=+1, z=+1).
 */

export type PieceKind = 'center' | 'corner' | 'edge';

export interface StickerDef {
  /** Outward face normal in the piece's own prototype frame. */
  readonly localFace: FaceId;
  /** Solved color (the face on the cube in the solved state). */
  readonly color: FaceId;
}

export interface PolarisPiece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly name: string;
  readonly shape: 0 | 1 | 2;
  /** Index into ORIENTATION_TABLE (one of the 24 cube rotations O). */
  readonly homeOrientId: number;
  /** Exact 3x3 matrix of `homeOrientId`. */
  readonly home: Mat3;
  /** Home corner index 0..7 for corners & edges, or -1 for centers. */
  readonly homeCorner: number;
  /** Visible face stickers of this piece (1 for center, 3 for corner, 2 for edge). */
  readonly stickers: readonly StickerDef[];
  /** Interior sample points in the prototype frame for exact physical legality / blocking tests. */
  readonly samples: readonly Vec3[];
}

export interface PolarisModel {
  readonly pieces: readonly PolarisPiece[];
  readonly centerIds: readonly number[];
  readonly cornerIds: readonly number[];
  readonly edgeIds: readonly number[];
  /** For each edge slot (0..23), its home centroid in world space for fast slot lookup. */
  readonly homeCentroids: readonly Vec3[];
}

function buildCenterSamples(): Vec3[] {
  // Sample inside the star on +z (F): 3|u| + |v| < 0.94 or |u| + 3|v| < 0.94
  const pts: Vec3[] = [
    [0, 0, 1],
    [0, 0.85, 1],
    [0, -0.85, 1],
    [0.85, 0, 1],
    [-0.85, 0, 1],
    [0.2, 0.2, 1],
    [-0.2, 0.2, 1],
    [0.2, -0.2, 1],
    [-0.2, -0.2, 1],
    [0, 0, 0.65],
  ];
  return pts;
}

function buildCornerSamples(): Vec3[] {
  // Prototype corner at UFR (+1, +1, +1)
  // On z=+1: x >= (y+1)/5 and y >= (x+1)/5; plus symmetric on x=+1, y=+1
  return [
    [1, 1, 1],
    [0.65, 0.65, 1],
    [0.95, 0.5, 1],
    [0.5, 0.95, 1],
    [1, 0.65, 0.65],
    [1, 0.95, 0.5],
    [1, 0.5, 0.95],
    [0.65, 1, 0.65],
    [0.95, 1, 0.5],
    [0.5, 1, 0.95],
    [0.34, 0.34, 1],
    [1, 0.34, 0.34],
    [0.34, 1, 0.34],
  ];
}

function buildEdgeSamples(): Vec3[] {
  // Prototype edge at UFR's U-F edge (yz edge: x small in [0.04, 0.36], y, z near 1)
  // On z=+1: 3x + y >= 1 and -5x + y + 1 >= 0 (with cornerCutOffset)
  // On y=+1: 3x + z >= 1 and -5x + z + 1 >= 0
  return [
    [0.14, 0.95, 1],
    [0.08, 0.85, 1],
    [0.22, 0.88, 1],
    [0.24, 0.55, 1],
    [0.14, 1, 0.95],
    [0.08, 1, 0.85],
    [0.22, 1, 0.88],
    [0.24, 1, 0.55],
    [0.28, 0.95, 0.95],
  ];
}

/** Find the cube rotation (in the first 24 elements of ORIENTATION_TABLE) mapping v0 -> t0 and v1 -> t1. */
function findCubeRotation(v0: Vec3, t0: Vec3, v1: Vec3, t1: Vec3): number {
  for (let i = 0; i < 24; i++) {
    const m = ORIENTATION_TABLE.get(i);
    const a0 = [
      m[0] * v0[0] + m[1] * v0[1] + m[2] * v0[2],
      m[3] * v0[0] + m[4] * v0[1] + m[5] * v0[2],
      m[6] * v0[0] + m[7] * v0[1] + m[8] * v0[2],
    ];
    const a1 = [
      m[0] * v1[0] + m[1] * v1[1] + m[2] * v1[2],
      m[3] * v1[0] + m[4] * v1[1] + m[5] * v1[2],
      m[6] * v1[0] + m[7] * v1[1] + m[8] * v1[2],
    ];
    if (
      Math.abs(a0[0] - t0[0]) + Math.abs(a0[1] - t0[1]) + Math.abs(a0[2] - t0[2]) < 1e-5 &&
      Math.abs(a1[0] - t1[0]) + Math.abs(a1[1] - t1[1]) + Math.abs(a1[2] - t1[2]) < 1e-5
    ) {
      return i;
    }
  }
  throw new Error(`No cube rotation maps (${v0})->(${t0}), (${v1})->(${t1})`);
}

/** Map a prototype local face normal through a cube rotation `m` to get its solved world face. */
function worldFace(m: Mat3, localFace: FaceId): FaceId {
  const n = FACE_NORMAL[localFace];
  const w: Vec3 = [
    m[0] * n[0] + m[1] * n[1] + m[2] * n[2],
    m[3] * n[0] + m[4] * n[1] + m[5] * n[2],
    m[6] * n[0] + m[7] * n[1] + m[8] * n[2],
  ];
  for (const f of FACE_IDS) {
    const fn = FACE_NORMAL[f];
    if (fn[0] * w[0] + fn[1] * w[1] + fn[2] * w[2] > 0.99) return f;
  }
  throw new Error('Rotated face not aligned to cube face');
}

function centroid(pts: readonly Vec3[], m: Mat3): Vec3 {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const p of pts) {
    sx += m[0] * p[0] + m[1] * p[1] + m[2] * p[2];
    sy += m[3] * p[0] + m[4] * p[1] + m[5] * p[2];
    sz += m[6] * p[0] + m[7] * p[1] + m[8] * p[2];
  }
  const inv = 1 / pts.length;
  return [sx * inv, sy * inv, sz * inv];
}

/** Cyclic 120° corner rotation matrices in the 24-cube-rotation table (x->y->z->x and inverse). */
const ROT_120_UFR = ORIENTATION_TABLE.find([0, 0, 1, 1, 0, 0, 0, 1, 0]); // maps U->F? Wait: (1,0,0)->(0,1,0)->(0,0,1)
const ROT_240_UFR = ORIENTATION_TABLE.find([0, 1, 0, 0, 0, 1, 1, 0, 0]);

/** Find a cube rotation mapping UFR (+1,+1,+1) to corner `c` while mapping (+1,0,0) onto one of `c`'s faces. */
function cornerHomeOrient(c: CornerDef): number {
  const [sx, sy, sz] = c.sign;
  // Map (1,1,1) -> (sx, sy, sz). Pick a proper cube rotation:
  // If det([sx,0,0], [0,sy,0], [0,0,sz]) == 1 (T1: sx*sy*sz === 1), diag(sx, sy, sz) is in O!
  // If T2 (sx*sy*sz === -1), swap x and y: maps (1,0,0)->(0,sy,0), (0,1,0)->(sx,0,0), (0,0,1)->(0,0,sz) (det = +1!).
  if (c.tet === 1) {
    return ORIENTATION_TABLE.find([sx, 0, 0, 0, sy, 0, 0, 0, sz]);
  }
  return ORIENTATION_TABLE.find([0, sx, 0, sy, 0, 0, 0, 0, sz]);
}

export function buildModel(): PolarisModel {
  const pieces: PolarisPiece[] = [];
  const centerIds: number[] = [];
  const cornerIds: number[] = [];
  const edgeIds: number[] = [];
  const homeCentroids: Vec3[] = [];

  const centerSamples = buildCenterSamples();
  const cornerSamples = buildCornerSamples();
  const edgeSamples = buildEdgeSamples();

  // 1. 6 Star Centers (prototype on +z = F)
  const centerUpRef: Record<FaceId, Vec3> = {
    F: [0, 1, 0],
    B: [0, 1, 0],
    R: [0, 1, 0],
    L: [0, 1, 0],
    U: [0, 0, -1],
    D: [0, 0, 1],
  };
  for (const f of FACE_IDS) {
    const id = pieces.length;
    const homeOrientId = findCubeRotation([0, 0, 1], FACE_NORMAL[f], [0, 1, 0], centerUpRef[f]);
    const home = ORIENTATION_TABLE.get(homeOrientId);
    pieces.push({
      id,
      kind: 'center',
      name: f,
      shape: 0,
      homeOrientId,
      home,
      homeCorner: -1,
      stickers: [{ localFace: 'F', color: f }],
      samples: centerSamples,
    });
    centerIds.push(id);
    homeCentroids.push(centroid(centerSamples, home));
  }

  // 2. 8 Corners (prototype at UFR)
  for (const c of CORNERS) {
    const id = pieces.length;
    const homeOrientId = cornerHomeOrient(c);
    const home = ORIENTATION_TABLE.get(homeOrientId);
    pieces.push({
      id,
      kind: 'corner',
      name: c.name,
      shape: 1,
      homeOrientId,
      home,
      homeCorner: c.id,
      stickers: (['U', 'F', 'R'] as const).map((lf) => ({ localFace: lf, color: worldFace(home, lf) })),
      samples: cornerSamples,
    });
    cornerIds.push(id);
    homeCentroids.push(centroid(cornerSamples, home));
  }

  // 3. 24 Edge Triangles (3 per corner: cyclic 0, 1, 2 around corner axis)
  // Prototype edge sits at UFR's U-F edge (mid = (0, 1, 1), corner = (1, 1, 1)).
  // Applying 0°, 120°, 240° around UFR (IDENTITY, ROT_120_UFR, ROT_240_UFR) puts it on the 3 edges of UFR,
  // and multiplying by cornerHomeOrient(c) puts them on corner c!
  const cycleIds = [0, ROT_120_UFR, ROT_240_UFR];
  for (const c of CORNERS) {
    const cHomeId = cornerHomeOrient(c);
    const cHome = ORIENTATION_TABLE.get(cHomeId);
    for (let k = 0; k < 3; k++) {
      const id = pieces.length;
      const m = mat3Mul(cHome, ORIENTATION_TABLE.get(cycleIds[k]));
      const homeOrientId = ORIENTATION_TABLE.find(m);
      const fA = worldFace(m, 'U');
      const fB = worldFace(m, 'F');
      pieces.push({
        id,
        kind: 'edge',
        name: `${c.name}_${fA}${fB}`,
        shape: 2,
        homeOrientId,
        home: m,
        homeCorner: c.id,
        stickers: [
          { localFace: 'U', color: fA },
          { localFace: 'F', color: fB },
        ],
        samples: edgeSamples,
      });
      edgeIds.push(id);
      homeCentroids.push(centroid(edgeSamples, m));
    }
  }

  // Sanity: keep PATTERN referenced so config/pieces remain coupled
  void PATTERN;

  return { pieces, centerIds, cornerIds, edgeIds, homeCentroids };
}

export function slotName(model: PolarisModel, pieceId: number): string {
  return model.pieces[pieceId].name;
}
