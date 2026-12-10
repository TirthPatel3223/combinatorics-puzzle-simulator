/**
 * Mechanics, cut-stop discovery, and exact state tracking for the DaYan BiYiNiao Cube.
 *
 * Uses the 12 pentagonal spherical-cut axes with `OrientationTable` exact interning so arbitrary
 * sequences of ~67.1° / ~146.4° turns never drift, while the 4 alternating corners remain fixed
 * on `fixed-frame` (piece index 34).
 */

import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { ALIGN_TOL, STRADDLE_TOL } from './config';
import { AXES, AXIS_COUNT, CUT_SPHERES, FACE_NORMAL, NEIGHBOURS, sphereSd } from './geometry';
import {
  MOVING_PIECE_COUNT,
  PIECES,
  PIECE_COUNT,
  SHAPES,
  SHAPE_CUTS,
  type PiecePlacement,
  faceOfNormal,
} from './pieces';
import { SHAPE_SAMPLES, type ShapeSamples } from './samples';

export type TurnDir = 1 | -1;

export interface Turn {
  readonly axis: number;
  /** Signed rotation angle in radians (dir * magnitude). */
  readonly angle: number;
  readonly rotId: number;
}

export interface Stop {
  readonly turn: Turn;
  /** Unsigned angle in (0, 2pi), sorted ascending along `dir`. */
  readonly angle: number;
  /** How many neighbours in NEIGHBOURS[axis] are completely clear (unblocked) at this stop. */
  readonly unblocked: number;
}

const TAU = 2 * Math.PI;

function normPos(a: number): number {
  let x = a % TAU;
  if (x < 0) x += TAU;
  return x;
}

/** Whether sample points in local `s` transformed by `m` straddle cut sphere `axis`. */
function straddlesSphere(s: ShapeSamples, m: Mat3, axis: number, tol = STRADDLE_TOL): boolean {
  const sp = CUT_SPHERES[axis];
  const cx = m[0] * s.center[0] + m[1] * s.center[1] + m[2] * s.center[2] - sp.center[0];
  const cy = m[3] * s.center[0] + m[4] * s.center[1] + m[5] * s.center[2] - sp.center[1];
  const cz = m[6] * s.center[0] + m[7] * s.center[1] + m[8] * s.center[2] - sp.center[2];
  const dc = Math.hypot(cx, cy, cz);
  if (Math.abs(dc - sp.radius) > s.radius + tol) return false;

  const pts = s.pts;
  let hasIn = false;
  let hasOut = false;
  for (let i = 0; i < pts.length; i += 3) {
    const px = pts[i], py = pts[i + 1], pz = pts[i + 2];
    const wx = m[0] * px + m[1] * py + m[2] * pz - sp.center[0];
    const wy = m[3] * px + m[4] * py + m[5] * pz - sp.center[1];
    const wz = m[6] * px + m[7] * py + m[8] * pz - sp.center[2];
    const d = Math.hypot(wx, wy, wz) - sp.radius;
    if (d < -tol) hasIn = true;
    else if (d > tol) hasOut = true;
    if (hasIn && hasOut) return true;
  }
  return false;
}

function isInsideSphere(s: ShapeSamples, m: Mat3): (axis: number) => boolean {
  return (axis: number) => {
    const c = mat3Vec(m, s.center);
    return sphereSd(axis, c[0], c[1], c[2]) < 0;
  };
}

export class BiYiNiaoModel {
  readonly placements: readonly PiecePlacement[] = PIECES;
  readonly samples: readonly ShapeSamples[] = SHAPE_SAMPLES;
  readonly table = new OrientationTable();
  /** Precomputed OrientationTable ids of initial solved placements (base matrices). */
  readonly solvedOrientIds: readonly number[];

  constructor() {
    this.solvedOrientIds = PIECES.map((p) => this.table.intern(p.orientation));
  }
}

export class BiYiNiaoState {
  readonly model: BiYiNiaoModel;
  /** Orientation id of each piece's cumulative delta from solved (IDENTITY initially). */
  private readonly deltaIds: Int32Array;
  /** Cumulative orientation id = delta * solvedBase (maps canonical shape space -> current world). */
  private readonly worldIds: Int32Array;
  private cachedFree: Set<number> | null = null;
  private cachedMembers: number[][] | null = null;

  private constructor(model: BiYiNiaoModel, deltaIds: Int32Array, worldIds: Int32Array) {
    this.model = model;
    this.deltaIds = deltaIds;
    this.worldIds = worldIds;
  }

  static solved(model = new BiYiNiaoModel()): BiYiNiaoState {
    const d = new Int32Array(PIECE_COUNT);
    const w = Int32Array.from(model.solvedOrientIds);
    return new BiYiNiaoState(model, d, w);
  }

  clone(): BiYiNiaoState {
    return new BiYiNiaoState(
      this.model,
      new Int32Array(this.deltaIds),
      new Int32Array(this.worldIds),
    );
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.worldIds[piece]);
  }

  deltaMatrix(piece: number): Mat3 {
    return this.model.table.get(this.deltaIds[piece]);
  }

  isAtHome(piece: number): boolean {
    return this.deltaIds[piece] === 0;
  }

  center(piece: number): Vec3 {
    const p = this.model.placements[piece];
    return mat3Vec(this.deltaMatrix(piece), p.center);
  }

  /** Whether any moving piece currently straddles `axis`'s cut sphere. */
  isBlocked(axis: number): boolean {
    for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
      const s = this.model.samples[this.model.placements[i].shape];
      if (straddlesSphere(s, this.matrix(i), axis)) return true;
    }
    return false;
  }

  canTurn(axis: number): boolean {
    return this.freeAxes().has(axis);
  }

  freeAxes(): ReadonlySet<number> {
    if (this.cachedFree) return this.cachedFree;
    const set = new Set<number>();
    for (let a = 0; a < AXIS_COUNT; a++) {
      if (!this.isBlocked(a)) set.add(a);
    }
    this.cachedFree = set;
    return set;
  }

  /** Moving pieces whose centers currently sit inside cut sphere `axis`. */
  members(axis: number): readonly number[] {
    if (!this.cachedMembers) {
      this.cachedMembers = Array.from({ length: AXIS_COUNT }, () => []);
      for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
        const s = this.model.samples[this.model.placements[i].shape];
        const inside = isInsideSphere(s, this.matrix(i));
        for (let a = 0; a < AXIS_COUNT; a++) {
          if (inside(a)) this.cachedMembers[a].push(i);
        }
      }
    }
    return this.cachedMembers[axis];
  }

  /** Legal aligned stop angles in `(0, 2pi)` when turning `axis` in direction `dir` (1 = CCW, -1 = CW). */
  stops(axis: number, dir: TurnDir = 1): Stop[] {
    if (!this.canTurn(axis)) return [];
    const ax = AXES[axis];
    const moving = this.members(axis);

    const cands: Array<{ angle: number; c: number; s: number }> = [];
    const pushCand = (angle: number, c: number, s: number) => {
      const a = normPos(dir > 0 ? angle : -angle);
      if (a < ALIGN_TOL || a > TAU - ALIGN_TOL) return;
      if (cands.some((q) => Math.abs(q.angle - a) < ALIGN_TOL)) return;
      cands.push({ angle: a, c, s });
    };

    for (const pid of moving) {
      const m = this.matrix(pid);
      const cuts = SHAPE_CUTS[this.model.placements[pid].shape];
      for (const cut of cuts) {
        const w = mat3Vec(m, cut.axis);
        const wd = dot(w, ax);
        for (const j of NEIGHBOURS[axis]) {
          if (Math.abs(wd - dot(AXES[j], ax)) > 1e-3) continue;
          const res = aligningTurn(ax, w, AXES[j]);
          if (res) pushCand(res.angle, res.c, res.s);
        }
      }
    }

    cands.sort((u, v) => u.angle - v.angle);

    const out: Stop[] = [];
    for (const cand of cands) {
      const rMat = rotation(ax, cand.c, cand.s);
      const rotId = this.model.table.intern(rMat);
      let alignedLocal = 0;
      let unblockedGlobal = 0;
      for (const j of NEIGHBOURS[axis]) {
        let movStraddles = false;
        let statStraddles = false;
        for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
          const isMov = moving.includes(i);
          if (!isMov && statStraddles) continue;
          if (isMov && movStraddles) continue;
          const wMat = isMov ? mat3Mul(rMat, this.matrix(i)) : this.matrix(i);
          const s = this.model.samples[this.model.placements[i].shape];
          if (straddlesSphere(s, wMat, j)) {
            if (isMov) movStraddles = true;
            else statStraddles = true;
          }
          if (movStraddles) break;
        }
        if (!movStraddles) {
          alignedLocal++;
          if (!statStraddles) unblockedGlobal++;
        }
      }
      if (alignedLocal > 0) {
        out.push({
          turn: { axis, angle: dir * cand.angle, rotId },
          angle: cand.angle,
          unblocked: unblockedGlobal,
        });
      }
    }
    return out;
  }

  /** Apply an already-constructed turn in place (or validate `canTurn` if `check`). */
  apply(turn: Turn, check = true): boolean {
    if (check && !this.canTurn(turn.axis)) return false;
    const moving = [...this.members(turn.axis)];
    for (const i of moving) {
      this.deltaIds[i] = this.model.table.mul(turn.rotId, this.deltaIds[i]);
      this.worldIds[i] = this.model.table.mul(turn.rotId, this.worldIds[i]);
    }
    this.cachedFree = null;
    this.cachedMembers = null;
    return true;
  }

  /** Maximum world coordinate across all moving piece sample points (`> 1.015` when out of cube). */
  maxExtent(): number {
    let maxC = 1;
    for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
      const m = this.matrix(i);
      const pts = this.model.samples[this.model.placements[i].shape].pts;
      for (let k = 0; k < pts.length; k += 3) {
        const x = Math.abs(m[0] * pts[k] + m[1] * pts[k + 1] + m[2] * pts[k + 2]);
        const y = Math.abs(m[3] * pts[k] + m[4] * pts[k + 1] + m[5] * pts[k + 2]);
        const z = Math.abs(m[6] * pts[k] + m[7] * pts[k + 1] + m[8] * pts[k + 2]);
        if (x > maxC) maxC = x;
        if (y > maxC) maxC = y;
        if (z > maxC) maxC = z;
      }
    }
    return maxC;
  }

  isCubeShape(): boolean {
    return this.freeAxes().size === AXIS_COUNT && this.maxExtent() <= 1.015;
  }

  outOfShapeCount(): number {
    let n = 0;
    const blocked = new Set<number>();
    for (let a = 0; a < AXIS_COUNT; a++) {
      if (this.isBlocked(a)) blocked.add(a);
    }
    for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
      const s = this.model.samples[this.model.placements[i].shape];
      const m = this.matrix(i);
      let out = false;
      for (const a of blocked) {
        if (straddlesSphere(s, m, a)) {
          out = true;
          break;
        }
      }
      if (!out) {
        const pts = s.pts;
        for (let k = 0; k < pts.length; k += 3) {
          const x = Math.abs(m[0] * pts[k] + m[1] * pts[k + 1] + m[2] * pts[k + 2]);
          const y = Math.abs(m[3] * pts[k] + m[4] * pts[k + 1] + m[5] * pts[k + 2]);
          const z = Math.abs(m[6] * pts[k] + m[7] * pts[k + 1] + m[8] * pts[k + 2]);
          if (x > 1.015 || y > 1.015 || z > 1.015) {
            out = true;
            break;
          }
        }
      }
      if (out) n++;
    }
    return n;
  }

  /** True when in cube shape and all 6 cube faces match their fixed corner colors. */
  isSolved(): boolean {
    if (!this.isCubeShape()) return false;
    const faceColor: number[] = [-1, -1, -1, -1, -1, -1];
    for (let i = 0; i < PIECE_COUNT; i++) {
      const p = this.model.placements[i];
      const shape = SHAPES[p.shape];
      const m = this.matrix(i);
      for (let k = 0; k < shape.faces.length; k++) {
        const f = faceOfNormal(mat3Vec(m, FACE_NORMAL[shape.faces[k]]));
        const col = p.colors[k];
        if (faceColor[f] === -1) faceColor[f] = col;
        else if (faceColor[f] !== col) return false;
      }
    }
    return true;
  }
}

export function invertTurn(model: BiYiNiaoModel, t: Turn): Turn {
  return {
    axis: t.axis,
    angle: -t.angle,
    rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))),
  };
}
