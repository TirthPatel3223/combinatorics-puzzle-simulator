import { IDENTITY3, type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import {
  type FaceId,
  FACE_ORDER,
  PUPPET_VARIANTS,
  type PuppetVariantId,
  R_SPHERE,
  type SliceId,
  SLICE_ORDER,
  type TurnAxisId,
} from './config';
import { PUPPET_PIECES, type PuppetPiece, type PuppetVoxelBox } from './pieces';

export type LayerMode = 'auto' | 'outer' | 'wide' | 'slice';

export interface PuppetMove {
  readonly axis: TurnAxisId;
  readonly layers: readonly (-1 | 0 | 1)[];
  readonly turns: -2 | -1 | 1 | 2;
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly move: PuppetMove;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
  readonly reason: 'ok' | 'straddle' | 'collision';
}

interface AxisSpec {
  readonly axisIdx: 0 | 1 | 2;
  readonly defaultLayer: -1 | 0 | 1;
  readonly dirSign: 1 | -1;
  readonly outward: Vec3;
}

export const TURN_AXIS_SPEC: Readonly<Record<TurnAxisId, AxisSpec>> = {
  U: { axisIdx: 1, defaultLayer: 1, dirSign: -1, outward: [0, 1, 0] },
  D: { axisIdx: 1, defaultLayer: -1, dirSign: 1, outward: [0, -1, 0] },
  E: { axisIdx: 1, defaultLayer: 0, dirSign: 1, outward: [0, -1, 0] },
  R: { axisIdx: 0, defaultLayer: 1, dirSign: -1, outward: [1, 0, 0] },
  L: { axisIdx: 0, defaultLayer: -1, dirSign: 1, outward: [-1, 0, 0] },
  M: { axisIdx: 0, defaultLayer: 0, dirSign: 1, outward: [-1, 0, 0] },
  F: { axisIdx: 2, defaultLayer: 1, dirSign: -1, outward: [0, 0, 1] },
  B: { axisIdx: 2, defaultLayer: -1, dirSign: 1, outward: [0, 0, -1] },
  S: { axisIdx: 2, defaultLayer: 0, dirSign: -1, outward: [0, 0, 1] },
};

export const ALL_TURN_AXES: readonly TurnAxisId[] = [...FACE_ORDER, ...SLICE_ORDER];

export function invertMove(m: PuppetMove): PuppetMove {
  return { axis: m.axis, layers: m.layers, turns: (-m.turns) as -2 | -1 | 1 | 2 };
}

export function moveAngleRad(m: PuppetMove): number {
  return m.turns * TURN_AXIS_SPEC[m.axis].dirSign * (Math.PI / 2);
}

function rotMatAxis(axisIdx: 0 | 1 | 2, angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axisIdx === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axisIdx === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

function rotInt90(axisIdx: 0 | 1 | 2, quarterTurns: number): Mat3 {
  const m = rotMatAxis(axisIdx, quarterTurns * (Math.PI / 2));
  return m.map((v) => Math.round(v)) as unknown as Mat3;
}

function pointInPieceLocal(x: number, y: number, z: number, boxes: readonly PuppetVoxelBox[], C: Vec3): boolean {
  const tol = 0.005;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      x > b.min[0] + tol &&
      x < b.max[0] - tol &&
      y > b.min[1] + tol &&
      y < b.max[1] - tol &&
      z > b.min[2] + tol &&
      z < b.max[2] - tol
    ) {
      if (b.carveSphere) {
        const d = Math.hypot(x - C[0], y - C[1], z - C[2]);
        if (d <= R_SPHERE + tol) continue;
      }
      return true;
    }
  }
  return false;
}

function matEquals(a: Mat3, b: Mat3): boolean {
  for (let i = 0; i < 9; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Pure TypeScript engine for MoYu Puppet Cube I & II.
 * Every piece stores an exact integer orientation matrix in O around `coreCenter`.
 */
export class PuppetState {
  readonly pieces: readonly PuppetPiece[];
  readonly coreCenter: Vec3;
  readonly mats: Mat3[];
  readonly invMats: Mat3[];

  private constructor(
    readonly variant: PuppetVariantId,
    mats: Mat3[],
  ) {
    this.pieces = PUPPET_PIECES[variant];
    this.coreCenter = PUPPET_VARIANTS[variant].coreCenter;
    this.mats = mats;
    this.invMats = mats.map((m) => mat3Transpose(m));
  }

  static solved(variant: PuppetVariantId): PuppetState {
    const pieces = PUPPET_PIECES[variant];
    return new PuppetState(
      variant,
      pieces.map(() => [...IDENTITY3] as Mat3),
    );
  }

  clone(): PuppetState {
    return new PuppetState(
      this.variant,
      this.mats.map((m) => [...m] as Mat3),
    );
  }

  matrix(pieceId: number): Mat3 {
    return this.mats[pieceId];
  }

  /** Transform a solved-space point by piece `pieceId`'s rotation around `coreCenter`. */
  transformPoint(pieceId: number, p: Vec3): Vec3 {
    const C = this.coreCenter;
    const rel: Vec3 = [p[0] - C[0], p[1] - C[1], p[2] - C[2]];
    const r = mat3Vec(this.mats[pieceId], rel);
    return [r[0] + C[0], r[1] + C[1], r[2] + C[2]];
  }

  /** Integer layer coordinates along `axisIdx` currently occupied by piece `pieceId`. */
  pieceAxisLayers(pieceId: number, axisIdx: 0 | 1 | 2): number[] {
    const m = this.mats[pieceId];
    const row0 = m[axisIdx * 3];
    const row1 = m[axisIdx * 3 + 1];
    const row2 = m[axisIdx * 3 + 2];
    const hl = this.pieces[pieceId].homeLayers;
    const vals: number[] = [];
    for (let i = 0; i < hl.length; i++) {
      const l = hl[i];
      const v = row0 * l[0] + row1 * l[1] + row2 * l[2];
      if (!vals.includes(v)) vals.push(v);
    }
    return vals;
  }

  /** Partition pieces against `layers` along `axis`. */
  partition(axis: TurnAxisId, layers: readonly (-1 | 0 | 1)[]): {
    moving: number[];
    stationary: number[];
    straddlers: number[];
  } {
    const { axisIdx } = TURN_AXIS_SPEC[axis];
    const moving: number[] = [];
    const stationary: number[] = [];
    const straddlers: number[] = [];
    for (let id = 0; id < this.pieces.length; id++) {
      const vals = this.pieceAxisLayers(id, axisIdx);
      let inSet = 0;
      let outSet = 0;
      for (const v of vals) {
        if (layers.includes(v as -1 | 0 | 1)) inSet++;
        else outSet++;
      }
      if (inSet > 0 && outSet === 0) moving.push(id);
      else if (outSet > 0 && inSet === 0) stationary.push(id);
      else straddlers.push(id);
    }
    return { moving, stationary, straddlers };
  }

  private checkCollisionSweep(
    axisIdx: 0 | 1 | 2,
    angleRad: number,
    turnsAbs: number,
    moving: readonly number[],
    stationary: readonly number[],
  ): number[] {
    const C = this.coreCenter;
    const nSteps = turnsAbs * 9; // every 10 degrees
    const statCentroids = stationary.map((sid) => this.transformPoint(sid, this.pieces[sid].centroid));
    const movRelCentroids = moving.map((mid) => {
      const w = this.transformPoint(mid, this.pieces[mid].centroid);
      return [w[0] - C[0], w[1] - C[1], w[2] - C[2]] as Vec3;
    });

    for (let k = 1; k < nSteps; k++) {
      const a = angleRad * (k / nSteps);
      const Rstep = rotMatAxis(axisIdx, a);
      const blockers = new Set<number>();

      for (let mi = 0; mi < moving.length; mi++) {
        const mid = moving[mi];
        const mPiece = this.pieces[mid];
        const mcRot = mat3Vec(Rstep, movRelCentroids[mi]);
        const mcWorld: Vec3 = [mcRot[0] + C[0], mcRot[1] + C[1], mcRot[2] + C[2]];

        // Pre-select stationary pieces whose bounding sphere overlaps moving piece's bounding sphere
        const candStat: number[] = [];
        for (let si = 0; si < stationary.length; si++) {
          const sid = stationary[si];
          const sc = statCentroids[si];
          const rSum = mPiece.radius + this.pieces[sid].radius;
          const dx = mcWorld[0] - sc[0];
          const dy = mcWorld[1] - sc[1];
          const dz = mcWorld[2] - sc[2];
          if (dx * dx + dy * dy + dz * dz <= rSum * rSum) {
            candStat.push(sid);
          }
        }
        if (candStat.length === 0) continue;

        const mMat = this.mats[mid];
        const combR = mat3Mul(Rstep, mMat);
        for (let pi = 0; pi < mPiece.samples.length; pi++) {
          const p = mPiece.samples[pi];
          const rx = p[0] - C[0];
          const ry = p[1] - C[1];
          const rz = p[2] - C[2];
          const wx = combR[0] * rx + combR[1] * ry + combR[2] * rz;
          const wy = combR[3] * rx + combR[4] * ry + combR[5] * rz;
          const wz = combR[6] * rx + combR[7] * ry + combR[8] * rz;

          for (let ci = 0; ci < candStat.length; ci++) {
            const sid = candStat[ci];
            const inv = this.invMats[sid];
            const lx = inv[0] * wx + inv[1] * wy + inv[2] * wz + C[0];
            const ly = inv[3] * wx + inv[4] * wy + inv[5] * wz + C[1];
            const lz = inv[6] * wx + inv[7] * wy + inv[8] * wz + C[2];
            if (pointInPieceLocal(lx, ly, lz, this.pieces[sid].boxes, C)) {
              blockers.add(sid);
            }
          }
        }
      }

      if (blockers.size > 0) return [...blockers];
    }
    return [];
  }

  /**
   * Check whether turning `axis` by `turns` (±1 or ±2) is legal under `layerMode`.
   * If `turns === 2` or `-2`, tries `turns` first and falls back to `-turns` if the opposite
   * 180° sweep direction is collision-free.
   */
  checkTurn(
    axis: TurnAxisId,
    turns: -2 | -1 | 1 | 2,
    layerMode: LayerMode = 'auto',
    explicitLayers?: readonly (-1 | 0 | 1)[],
  ): TurnCheck {
    const spec = TURN_AXIS_SPEC[axis];
    let candidateLayers: readonly (readonly (-1 | 0 | 1)[])[];
    if (explicitLayers) {
      candidateLayers = [explicitLayers];
    } else if (spec.defaultLayer === 0 || layerMode === 'slice') {
      candidateLayers = [[0]];
    } else if (layerMode === 'outer') {
      candidateLayers = [[spec.defaultLayer]];
    } else if (layerMode === 'wide') {
      candidateLayers = [[0, spec.defaultLayer]];
    } else {
      // 'auto': try single outer layer first; if straddled (e.g. by AP), widen to 2 layers.
      candidateLayers = [[spec.defaultLayer], [0, spec.defaultLayer]];
    }

    const turnOpts: readonly (-2 | -1 | 1 | 2)[] = Math.abs(turns) === 2 ? [turns, (-turns) as -2 | 2] : [turns];
    let lastFail: TurnCheck | null = null;

    for (const layers of candidateLayers) {
      const part = this.partition(axis, layers);
      if (part.straddlers.length > 0) {
        lastFail = {
          ok: false,
          move: { axis, layers, turns },
          moving: [],
          blockers: part.straddlers,
          reason: 'straddle',
        };
        continue;
      }
      if (part.moving.length === 0) continue;

      for (const tOpt of turnOpts) {
        const angle = tOpt * spec.dirSign * (Math.PI / 2);
        const blockers = this.checkCollisionSweep(
          spec.axisIdx,
          angle,
          Math.abs(tOpt),
          part.moving,
          part.stationary,
        );
        if (blockers.length === 0) {
          return {
            ok: true,
            move: { axis, layers, turns: tOpt },
            moving: part.moving,
            blockers: [],
            reason: 'ok',
          };
        }
        lastFail = {
          ok: false,
          move: { axis, layers, turns: tOpt },
          moving: part.moving,
          blockers,
          reason: 'collision',
        };
      }
    }

    return (
      lastFail ?? {
        ok: false,
        move: { axis, layers: candidateLayers[0], turns },
        moving: [],
        blockers: [],
        reason: 'straddle',
      }
    );
  }

  /** Apply an already-validated move (or validate if `validate = true`). */
  apply(move: PuppetMove, validate = false): boolean {
    let moving: readonly number[];
    let actualMove = move;
    if (validate) {
      const chk = this.checkTurn(move.axis, move.turns, 'auto', move.layers);
      if (!chk.ok) return false;
      moving = chk.moving;
      actualMove = chk.move;
    } else {
      moving = this.partition(move.axis, move.layers).moving;
    }
    const spec = TURN_AXIS_SPEC[actualMove.axis];
    const q = actualMove.turns * spec.dirSign;
    const R = rotInt90(spec.axisIdx, q);
    for (const id of moving) {
      this.mats[id] = mat3Mul(R, this.mats[id]);
      this.invMats[id] = mat3Transpose(this.mats[id]);
    }
    return true;
  }

  /** Return true if every piece matches solved (or a shared global rotation when `strict = false`). */
  isSolved(strict = false): boolean {
    const m0 = this.mats[0];
    if (strict && !matEquals(m0, IDENTITY3)) return false;
    for (let i = 1; i < this.mats.length; i++) {
      if (!matEquals(this.mats[i], m0)) return false;
    }
    return true;
  }

  /** Count how many pieces extend outside the [-1, 1]^3 solved cube bounding box. */
  protrudingCount(): number {
    let count = 0;
    const tol = 0.01;
    for (let id = 0; id < this.pieces.length; id++) {
      const piece = this.pieces[id];
      let out = false;
      for (const b of piece.boxes) {
        // Test the 8 corners of each box (if carved, check only corners outside R_SPHERE or center)
        for (let cx = 0; cx < 2 && !out; cx++) {
          const x = cx === 0 ? b.min[0] : b.max[0];
          for (let cy = 0; cy < 2 && !out; cy++) {
            const y = cy === 0 ? b.min[1] : b.max[1];
            for (let cz = 0; cz < 2 && !out; cz++) {
              const z = cz === 0 ? b.min[2] : b.max[2];
              if (b.carveSphere) {
                const C = this.coreCenter;
                if (Math.hypot(x - C[0], y - C[1], z - C[2]) < R_SPHERE) continue;
              }
              const w = this.transformPoint(id, [x, y, z]);
              if (
                Math.abs(w[0]) > 1 + tol ||
                Math.abs(w[1]) > 1 + tol ||
                Math.abs(w[2]) > 1 + tol
              ) {
                out = true;
              }
            }
          }
        }
        if (out) break;
      }
      if (out) count++;
    }
    return count;
  }

  isCube(): boolean {
    return this.protrudingCount() === 0;
  }

  /** Return all currently legal single-layer/wide/slice moves. */
  legalMoves(includeWide = true, includeSlices = true): PuppetMove[] {
    const out: PuppetMove[] = [];
    for (const face of FACE_ORDER) {
      for (const turns of [1, -1, 2] as const) {
        const chk = this.checkTurn(face, turns, 'outer');
        if (chk.ok) out.push(chk.move);
        if (includeWide) {
          const chkW = this.checkTurn(face, turns, 'wide');
          if (chkW.ok) out.push(chkW.move);
        }
      }
    }
    if (includeSlices) {
      for (const sl of SLICE_ORDER) {
        for (const turns of [1, -1, 2] as const) {
          const chk = this.checkTurn(sl, turns, 'slice');
          if (chk.ok) out.push(chk.move);
        }
      }
    }
    return out;
  }
}

export function isSliceAxis(axis: TurnAxisId): axis is SliceId {
  return axis === 'M' || axis === 'E' || axis === 'S';
}

export function isFaceAxis(axis: TurnAxisId): axis is FaceId {
  return !isSliceAxis(axis);
}
