import { type Mat3, type Vec3, axisAngleMat3, cross, mat3Mul, normalize } from '../puzzle/vec';
import { type FaceId, FACE_IDS, type MixupVariant, PATTERN } from './config';
import { CORNERS, type CornerDef, FACE_NORMAL, ORIENTATION_TABLE } from './geometry';

/**
 * Moving pieces of the MFJS MeiLong Skewb Mixup series:
 *   - V1 (`variant = 1`): 38 pieces (6 centers, 8 corners, 24 half-circles).
 *   - V2 (`variant = 2`): 62 pieces (6 centers, 8 corners, 48 quarter-circles).
 *   - V3 (`variant = 3`): 86 pieces (6 centers, 8 corners, 72 60°-sectors).
 */

export type PieceKind = 'center' | 'corner' | 'halfcircle';

export interface StickerDef {
  readonly localFace: FaceId;
  readonly color: FaceId;
}

export interface Mixup1Piece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly name: string;
  /** Shape index into ShapeGeometry[]: 0=center, 1=corner, 2..2+variant-1 = sector k. */
  readonly shape: number;
  readonly homeOrientId: number;
  readonly home: Mat3;
  readonly stickers: readonly StickerDef[];
  readonly samples: readonly Vec3[];
  readonly localSphereCenter: Vec3 | null;
  readonly localFaceNormal: Vec3 | null;
}

export interface Mixup1Model {
  readonly variant: MixupVariant;
  readonly pieces: readonly Mixup1Piece[];
  readonly centerIds: readonly number[];
  readonly cornerIds: readonly number[];
  /** Sector (half/quarter/third circle) piece IDs (`24 * variant` pieces). */
  readonly sectorIds: readonly number[];
  /** Alias for `sectorIds` for V1 compatibility. */
  readonly halfIds: readonly number[];
}

function buildCenterSamples(): Vec3[] {
  return [
    [0, 0, 1],
    [0.85, 0, 1],
    [-0.85, 0, 1],
    [0, 0.85, 1],
    [0, -0.85, 1],
    [0.2, 0.2, 1],
    [-0.2, 0.2, 1],
    [0.2, -0.2, 1],
    [-0.2, -0.2, 1],
    [0, 0, 0.65],
  ];
}

function buildCornerSamples(): Vec3[] {
  return [
    [1, 1, 1],
    [0.8, 0.8, 1],
    [1, 0.8, 0.8],
    [0.8, 1, 0.8],
    [0.55, 0.9, 1],
    [0.9, 0.55, 1],
    [1, 0.55, 0.9],
    [1, 0.9, 0.55],
    [0.55, 1, 0.9],
    [0.9, 1, 0.55],
    [0.55, 0.55, 0.55],
  ];
}

/** Build interior sample points for sector `sectorIdx` of `variant` slices on +z (+x, +y quadrant). */
function buildSectorSamples(variant: MixupVariant, sectorIdx: number): Vec3[] {
  const t = PATTERN.sphereCenterFactor;
  const C: Vec3 = [0.5 * t, 0.5 * t, t];
  const a = normalize(C);
  const uDir = normalize([1, 1, -1]); // outward toward Corner side; -uDir goes into Center side
  const vDir = cross(a, uDir);
  const r = PATTERN.sphereRadius;

  const th0 = (sectorIdx * Math.PI) / variant;
  const th1 = ((sectorIdx + 1) * Math.PI) / variant;
  const thMid = 0.5 * (th0 + th1);
  const thLo = th0 + 0.12 * (th1 - th0);
  const thHi = th1 - 0.12 * (th1 - th0);

  const pts: Vec3[] = [];
  for (const th of [thLo, thMid, thHi]) {
    const dir: Vec3 = [
      Math.cos(th) * vDir[0] - Math.sin(th) * uDir[0],
      Math.cos(th) * vDir[1] - Math.sin(th) * uDir[1],
      Math.cos(th) * vDir[2] - Math.sin(th) * uDir[2],
    ];
    for (const rad of [0.3 * r, 0.55 * r]) {
      // Shift along -a so the sample stays deep inside the solid (z < 0.98) without altering x + y - z
      pts.push([
        C[0] + rad * dir[0] - 0.22 * a[0],
        C[1] + rad * dir[1] - 0.22 * a[1],
        C[2] + rad * dir[2] - 0.22 * a[2],
      ]);
    }
  }
  return pts;
}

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

function cornerHomeOrient(c: CornerDef): number {
  const [sx, sy, sz] = c.sign;
  if (c.tet === 1) {
    return ORIENTATION_TABLE.find([sx, 0, 0, 0, sy, 0, 0, 0, sz]);
  }
  return ORIENTATION_TABLE.find([0, sx, 0, sy, 0, 0, 0, 0, sz]);
}

export function buildModel(variant: MixupVariant = 1): Mixup1Model {
  const pieces: Mixup1Piece[] = [];
  const centerIds: number[] = [];
  const cornerIds: number[] = [];
  const sectorIds: number[] = [];

  const centerSamples = buildCenterSamples();
  const cornerSamples = buildCornerSamples();
  const sectorSamples = Array.from({ length: variant }, (_, k) => buildSectorSamples(variant, k));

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
      stickers: [{ localFace: 'F', color: f }],
      samples: centerSamples,
      localSphereCenter: null,
      localFaceNormal: [0, 0, 1],
    });
    centerIds.push(id);
  }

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
      stickers: (['U', 'F', 'R'] as const).map((lf) => ({ localFace: lf, color: worldFace(home, lf) })),
      samples: cornerSamples,
      localSphereCenter: null,
      localFaceNormal: null,
    });
    cornerIds.push(id);
  }

  const t = PATTERN.sphereCenterFactor;
  const protoSphereCenter: Vec3 = [0.5 * t, 0.5 * t, t];
  const quadNames = ['++', '-+', '--', '+-'] as const;
  const rotZ = [0, 1, 2, 3].map((k) => axisAngleMat3([0, 0, 1], (k * Math.PI) / 2));

  for (const f of FACE_IDS) {
    const baseHomeId = findCubeRotation([0, 0, 1], FACE_NORMAL[f], [0, 1, 0], centerUpRef[f]);
    const baseHome = ORIENTATION_TABLE.get(baseHomeId);
    for (let q = 0; q < 4; q++) {
      const m = mat3Mul(baseHome, rotZ[q]);
      const homeOrientId = ORIENTATION_TABLE.find(m);
      for (let s = 0; s < variant; s++) {
        const id = pieces.length;
        pieces.push({
          id,
          kind: 'halfcircle',
          name: variant === 1 ? `${f}_${quadNames[q]}` : `${f}_${quadNames[q]}_${s}`,
          shape: 2 + s,
          homeOrientId,
          home: m,
          stickers: [{ localFace: 'F', color: f }],
          samples: sectorSamples[s],
          localSphereCenter: protoSphereCenter,
          localFaceNormal: [0, 0, 1],
        });
        sectorIds.push(id);
      }
    }
  }

  return { variant, pieces, centerIds, cornerIds, sectorIds, halfIds: sectorIds };
}
