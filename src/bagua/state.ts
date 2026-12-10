import { type Mat3, type Vec3, dot, IDENTITY3, mat3Transpose } from '../puzzle/vec';
import { signedDistance } from '../puzzle/planes';
import {
  CUT_D1,
  FACE_ORDER,
  OVERLAP_TOL,
  STRADDLE_TOL,
  type FaceId,
} from './config';
import { FACES } from './geometry';
import {
  OrientationTable,
  faceTurnAngleMat3,
  faceTurnMat3,
  rotateVec3,
} from './orient';
import { BAGUA_PIECES, type BaguaPiece } from './pieces';

export interface BaguaMove {
  readonly face: FaceId;
  /** Signed integer in `{-3, -2, -1, 1, 2, 3, 4}` representing multiples of 45° clockwise looking at `face`. */
  readonly steps: number;
}

export interface TurnCheckResult {
  readonly ok: boolean;
  readonly reason?: 'straddle' | 'collision';
  readonly moving: readonly number[];
  readonly straddlers: readonly number[];
}

export function normalizeSteps(steps: number): number {
  const r = ((Math.round(steps) % 8) + 8) % 8;
  if (r === 0) return 0;
  return r > 4 ? r - 8 : r;
}

export function invertMove(m: BaguaMove): BaguaMove {
  const s = normalizeSteps(m.steps);
  return { face: m.face, steps: s === 4 ? 4 : -s };
}

function projectBounds(
  samples: readonly Vec3[],
  mat: Mat3,
  axis: Vec3,
): readonly [number, number] {
  // Dot of rotated sample (mat * v) with axis = dot(v, mat^T * axis) -> zero allocations.
  const lx = mat[0] * axis[0] + mat[3] * axis[1] + mat[6] * axis[2];
  const ly = mat[1] * axis[0] + mat[4] * axis[1] + mat[7] * axis[2];
  const lz = mat[2] * axis[0] + mat[5] * axis[1] + mat[8] * axis[2];
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const pr = p[0] * lx + p[1] * ly + p[2] * lz;
    if (pr < min) min = pr;
    if (pr > max) max = pr;
  }
  return [min, max];
}

function minSampleSdInPiece(
  movingPiece: BaguaPiece,
  movingMat: Mat3,
  stationaryPiece: BaguaPiece,
  stationaryMat: Mat3,
): number {
  // Transform moving sample into stationary piece's local frame: q = stationaryMat^T * (movingMat * v)
  const rel = mat3MulLocal(mat3Transpose(stationaryMat), movingMat);
  let bestMaxSd = Infinity;
  const { planes } = stationaryPiece;
  const { samples } = movingPiece;
  for (let si = 0; si < samples.length; si++) {
    const q = rotateVec3(rel, samples[si]);
    let pieceSd = -Infinity;
    for (let pi = 0; pi < planes.length; pi++) {
      const sd = signedDistance(planes[pi], q);
      if (sd > pieceSd) {
        pieceSd = sd;
        if (pieceSd >= bestMaxSd) break;
      }
    }
    if (pieceSd < bestMaxSd) {
      bestMaxSd = pieceSd;
      if (bestMaxSd < -OVERLAP_TOL) return bestMaxSd;
    }
  }
  return bestMaxSd;
}

function mat3MulLocal(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function worldCentroidsCollide(
  pA: BaguaPiece,
  mA: Mat3,
  pB: BaguaPiece,
  mB: Mat3,
): boolean {
  const cA = rotateVec3(mA, pA.poly.centroid);
  const cB = rotateVec3(mB, pB.poly.centroid);
  const dx = cA[0] - cB[0];
  const dy = cA[1] - cB[1];
  const dz = cA[2] - cB[2];
  const maxD = pA.radius + pB.radius;
  return dx * dx + dy * dy + dz * dz <= maxD * maxD;
}

export class BaguaState {
  readonly pieces: readonly BaguaPiece[];
  readonly orients: OrientationTable;
  private readonly orientIdx: Int32Array;

  private constructor(
    pieces: readonly BaguaPiece[],
    orients: OrientationTable,
    orientIdx: Int32Array,
  ) {
    this.pieces = pieces;
    this.orients = orients;
    this.orientIdx = orientIdx;
  }

  static solved(): BaguaState {
    const pieces = BAGUA_PIECES;
    return new BaguaState(
      pieces,
      new OrientationTable(),
      new Int32Array(pieces.length),
    );
  }

  clone(): BaguaState {
    // Share the interned OrientationTable? Safer per-state table or shared table: clone copies indices and table.
    const table = new OrientationTable();
    for (let i = 1; i < this.orients.size; i++) table.intern(this.orients.get(i));
    return new BaguaState(this.pieces, table, new Int32Array(this.orientIdx));
  }

  orientation(pieceId: number): Mat3 {
    return this.orients.get(this.orientIdx[pieceId]);
  }

  orientationIndex(pieceId: number): number {
    return this.orientIdx[pieceId];
  }

  /** Test whether `face` can physically rotate by `steps * 45°`, returning moving piece indices or block reason. */
  checkTurn(face: FaceId, rawSteps: number): TurnCheckResult {
    const steps = normalizeSteps(rawSteps);
    if (steps === 0) return { ok: true, moving: [], straddlers: [] };

    const axis = FACES[face].normal;
    const moving: number[] = [];
    const stationary: number[] = [];
    const straddlers: number[] = [];
    const minProjs = new Float64Array(this.pieces.length);
    const maxProjs = new Float64Array(this.pieces.length);

    for (let i = 0; i < this.pieces.length; i++) {
      const m = this.orients.get(this.orientIdx[i]);
      const [minP, maxP] = projectBounds(this.pieces[i].samples, m, axis);
      minProjs[i] = minP;
      maxProjs[i] = maxP;
      if (minP >= CUT_D1 - STRADDLE_TOL) {
        moving.push(i);
      } else if (maxP <= CUT_D1 + STRADDLE_TOL) {
        stationary.push(i);
      } else {
        straddlers.push(i);
      }
    }

    if (straddlers.length > 0) {
      return { ok: false, reason: 'straddle', moving, straddlers };
    }

    // Rotation around `axis` preserves every point's projection along `axis`.
    // Only pairs whose `axis` intervals overlap by > OVERLAP_TOL can collide.
    const candidatePairs: [number, number][] = [];
    for (let mi = 0; mi < moving.length; mi++) {
      const pidM = moving[mi];
      const minM = minProjs[pidM];
      for (let si = 0; si < stationary.length; si++) {
        const pidS = stationary[si];
        if (maxProjs[pidS] - minM <= OVERLAP_TOL) continue;
        const pM = this.pieces[pidM];
        const pS = this.pieces[pidS];
        const mM0 = this.orients.get(this.orientIdx[pidM]);
        const mS0 = this.orients.get(this.orientIdx[pidS]);
        // Also skip unless radial distances from `axis` overlap.
        const cM = rotateVec3(mM0, pM.poly.centroid);
        const cS = rotateVec3(mS0, pS.poly.centroid);
        const cMd = dot(cM, axis);
        const cSd = dot(cS, axis);
        const rM = Math.sqrt(Math.max(0, dot(cM, cM) - cMd * cMd));
        const rS = Math.sqrt(Math.max(0, dot(cS, cS) - cSd * cSd));
        if (Math.abs(rM - rS) > pM.radius + pS.radius) continue;
        candidatePairs.push([pidM, pidS]);
      }
    }

    if (candidatePairs.length === 0) {
      return { ok: true, moving, straddlers: [] };
    }

    // Swept 3D collision check in <= 15° increments along the turn path plus exact target angle.
    const totalDeg = Math.abs(steps) * 45;
    const sign = Math.sign(steps);
    const subSteps = Math.max(3, Math.ceil(totalDeg / 15));

    for (let s = 1; s <= subSteps; s++) {
      const rot =
        s === subSteps
          ? faceTurnMat3(face, steps)
          : faceTurnAngleMat3(face, sign * ((s * totalDeg * Math.PI) / 180 / subSteps));

      for (let pi = 0; pi < candidatePairs.length; pi++) {
        const [pidM, pidS] = candidatePairs[pi];
        const pM = this.pieces[pidM];
        const pS = this.pieces[pidS];
        const mM = mat3MulLocal(rot, this.orients.get(this.orientIdx[pidM]));
        const mS = this.orients.get(this.orientIdx[pidS]);
        if (!worldCentroidsCollide(pM, mM, pS, mS)) continue;
        if (
          minSampleSdInPiece(pM, mM, pS, mS) < -OVERLAP_TOL ||
          minSampleSdInPiece(pS, mS, pM, mM) < -OVERLAP_TOL
        ) {
          return { ok: false, reason: 'collision', moving, straddlers: [] };
        }
      }
    }

    return { ok: true, moving, straddlers: [] };
  }

  /** Apply a legal turn and return moving piece ids, or null if physically blocked. */
  apply(move: BaguaMove): readonly number[] | null {
    const steps = normalizeSteps(move.steps);
    if (steps === 0) return [];
    const check = this.checkTurn(move.face, steps);
    if (!check.ok) return null;
    const rot = faceTurnMat3(move.face, steps);
    for (let i = 0; i < check.moving.length; i++) {
      const pid = check.moving[i];
      this.orientIdx[pid] = this.orients.compose(rot, this.orientIdx[pid]);
    }
    return check.moving;
  }

  /** Check whether a piece belongs cleanly to a face (all pieces with `applyForce` disabled). */
  legalStepsForFace(face: FaceId): number[] {
    const legal: number[] = [];
    for (const s of [1, -1, 2, -2, 3, -3, 4]) {
      if (this.checkTurn(face, s).ok) legal.push(s);
    }
    return legal;
  }

  legalMoves(): BaguaMove[] {
    const out: BaguaMove[] = [];
    for (const face of FACE_ORDER) {
      for (const steps of [1, -1, 2, -2, 4]) {
        if (this.checkTurn(face, steps).ok) out.push({ face, steps });
      }
    }
    return out;
  }

  /** Maximum world axis coordinate across all piece vertices (`> 1.01` when shape-shifted). */
  maxExtent(): number {
    let maxC = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const m = this.orients.get(this.orientIdx[i]);
      const verts = this.pieces[i].poly.vertices;
      for (let vi = 0; vi < verts.length; vi++) {
        const w = rotateVec3(m, verts[vi]);
        const ax = Math.abs(w[0]);
        const ay = Math.abs(w[1]);
        const az = Math.abs(w[2]);
        if (ax > maxC) maxC = ax;
        if (ay > maxC) maxC = ay;
        if (az > maxC) maxC = az;
      }
    }
    return maxC;
  }

  isCube(eps = 0.015): boolean {
    return this.maxExtent() <= 1 + eps;
  }

  /** Count pieces whose orientation is not solved up to face-symmetries of identical piece types. */
  isSolved(): boolean {
    // Compare rendered sticker colors against home solved colors on each face (`n·x = 1`).
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      const m = this.orients.get(this.orientIdx[i]);
      for (let si = 0; si < p.stickers.length; si++) {
        const st = p.stickers[si];
        const wn = rotateVec3(m, st.normal);
        if (dot(wn, FACES[st.face].normal) < 1 - 1e-4) return false;
      }
    }
    return true;
  }

  /** Number of pieces currently displaced from their solved orientations. */
  displacedCount(): number {
    let count = 0;
    for (let i = 0; i < this.orientIdx.length; i++) {
      if (!this.orients.isIdentity(this.orientIdx[i])) count++;
    }
    return count;
  }

  get identity(): typeof IDENTITY3 {
    return IDENTITY3;
  }
}
