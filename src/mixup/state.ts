import { type Mat3, type Vec3, cross, dot, length, scale, sub } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { OrientationTable, rotateVec3 } from './orient';
import {
  buildSlicesForSpec,
  type SliceId,
  type SliceSpec,
  sliceTurnMat3,
} from './geometry';
import { OctaSweeper } from './octaTurn';
import { countWrongColors } from './icosaShell';
import { buildMixupPieces, type PieceDef } from './pieces';

export interface PiecePose {
  /** Piece orientation index into `MixupState.orients`. */
  readonly orient: number;
}

export interface TurnCheckOk {
  readonly ok: true;
  readonly slice: SliceSpec;
  /** Indices of pieces in the rotating slice slab. */
  readonly movingIndices: readonly number[];
  /** Indices of pieces outside the slice slab (stationary). */
  readonly stationaryIndices: readonly number[];
}

export interface TurnCheckBlocked {
  readonly ok: false;
  readonly slice: SliceSpec;
  readonly reason: 'straddle' | 'collision' | 'unknown-slice';
  readonly blockers: readonly number[];
}

export type TurnCheck = TurnCheckOk | TurnCheckBlocked;

export interface SolvedCheck {
  readonly solved: boolean;
  /** Number of pieces not in identity (modulo whole-puzzle rigid rotation). */
  readonly misplacedCount: number;
}

const STRADDLE_EPS = 1e-4;
const SLAB_EPS = 1e-4;
const SAT_OVERLAP_EPS = 1e-3;

function distinctEdgeDirs(verts: readonly Vec3[], faces: PieceDef['poly']['faces']): Vec3[] {
  const dirs: Vec3[] = [];
  for (const f of faces) {
    const n = f.verts.length;
    for (let i = 0; i < n; i++) {
      const e = sub(verts[f.verts[(i + 1) % n]], verts[f.verts[i]]);
      const len = length(e);
      if (len < 1e-7) continue;
      const u = scale(e, 1 / len);
      let dup = false;
      for (const d of dirs) {
        const c = Math.abs(dot(u, d));
        if (c > 1 - 1e-4) {
          dup = true;
          break;
        }
      }
      if (!dup) dirs.push(u);
    }
  }
  return dirs;
}

function projectRange(verts: readonly Vec3[], axis: Vec3): readonly [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const v of verts) {
    const p = dot(v, axis);
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return [min, max];
}

function polyhedraOverlap(
  aVerts: readonly Vec3[],
  aFaces: PieceDef['poly']['faces'],
  aRot: Mat3,
  bVerts: readonly Vec3[],
  bFaces: PieceDef['poly']['faces'],
  bRot: Mat3,
): boolean {
  // Fast AABB prune
  let ax0 = Infinity, ax1 = -Infinity, ay0 = Infinity, ay1 = -Infinity, az0 = Infinity, az1 = -Infinity;
  for (const v of aVerts) {
    if (v[0] < ax0) ax0 = v[0];
    if (v[0] > ax1) ax1 = v[0];
    if (v[1] < ay0) ay0 = v[1];
    if (v[1] > ay1) ay1 = v[1];
    if (v[2] < az0) az0 = v[2];
    if (v[2] > az1) az1 = v[2];
  }
  let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const v of bVerts) {
    if (v[0] < bx0) bx0 = v[0];
    if (v[0] > bx1) bx1 = v[0];
    if (v[1] < by0) by0 = v[1];
    if (v[1] > by1) by1 = v[1];
    if (v[2] < bz0) bz0 = v[2];
    if (v[2] > bz1) bz1 = v[2];
  }
  if (
    ax1 - bx0 <= SAT_OVERLAP_EPS ||
    bx1 - ax0 <= SAT_OVERLAP_EPS ||
    ay1 - by0 <= SAT_OVERLAP_EPS ||
    by1 - ay0 <= SAT_OVERLAP_EPS ||
    az1 - bz0 <= SAT_OVERLAP_EPS ||
    bz1 - az0 <= SAT_OVERLAP_EPS
  ) {
    return false;
  }

  // Test face normals of A and B
  for (const f of aFaces) {
    const n = rotateVec3(aRot, f.plane.n);
    const [a0, a1] = projectRange(aVerts, n);
    const [b0, b1] = projectRange(bVerts, n);
    if (a1 - b0 <= SAT_OVERLAP_EPS || b1 - a0 <= SAT_OVERLAP_EPS) return false;
  }
  for (const f of bFaces) {
    const n = rotateVec3(bRot, f.plane.n);
    const [a0, a1] = projectRange(aVerts, n);
    const [b0, b1] = projectRange(bVerts, n);
    if (a1 - b0 <= SAT_OVERLAP_EPS || b1 - a0 <= SAT_OVERLAP_EPS) return false;
  }

  // Edge cross products
  const dirsA = distinctEdgeDirs(aVerts, aFaces);
  const dirsB = distinctEdgeDirs(bVerts, bFaces);
  for (const da of dirsA) {
    for (const db of dirsB) {
      const ax = cross(da, db);
      const l = length(ax);
      if (l < 1e-5) continue;
      const n = scale(ax, 1 / l);
      const [a0, a1] = projectRange(aVerts, n);
      const [b0, b1] = projectRange(bVerts, n);
      if (a1 - b0 <= SAT_OVERLAP_EPS || b1 - a0 <= SAT_OVERLAP_EPS) return false;
    }
  }
  return true;
}

/** Octahedral Mixups: pieces, orientations and known contacts are shared by all states of a puzzle. */
const octaShared = new Map<string, { readonly pieces: readonly PieceDef[]; readonly orients: OrientationTable; readonly sweeper: OctaSweeper }>();
function octaData(spec: MixupSpec) {
  let d = octaShared.get(spec.id);
  if (!d) {
    const pieces = buildMixupPieces(spec);
    octaShared.set(spec.id, (d = { pieces, orients: new OrientationTable(), sweeper: new OctaSweeper(pieces, spec.play ?? 0) }));
  }
  return d;
}

export class MixupState {
  readonly spec: MixupSpec;
  readonly pieces: readonly PieceDef[];
  readonly slices: readonly SliceSpec[];
  readonly sliceMap: ReadonlyMap<SliceId, SliceSpec>;
  readonly orients: OrientationTable;
  private poses: PiecePose[];
  /** For `extents`, by piece and then orientation. */
  private readonly reach: (readonly [Vec3, Vec3])[][];
  /** For every piece, the indices of all convex parts of its rigid group (just itself when ungrouped). */
  private readonly members: readonly (readonly number[])[];

  constructor(
    spec: MixupSpec,
    pieces?: readonly PieceDef[],
    slices?: readonly SliceSpec[],
    orients?: OrientationTable,
    poses?: PiecePose[],
    reach?: (readonly [Vec3, Vec3])[][],
  ) {
    this.spec = spec;
    this.pieces = pieces ?? buildMixupPieces(spec);
    this.slices = slices ?? buildSlicesForSpec(spec);
    this.sliceMap = new Map(this.slices.map((s) => [s.id, s]));
    this.orients = orients ?? new OrientationTable();
    this.poses = poses ?? this.pieces.map(() => ({ orient: 0 }));
    this.reach = reach ?? [];
    const byGroup = new Map<number, number[]>();
    this.pieces.forEach((p, i) => {
      if (p.group === undefined) return;
      const list = byGroup.get(p.group) ?? [];
      list.push(i);
      byGroup.set(p.group, list);
    });
    this.members = this.pieces.map((p, i) => (p.group === undefined ? [i] : byGroup.get(p.group)!));
  }

  static solved(spec: MixupSpec): MixupState {
    if (spec.octa) return new MixupState(spec, octaData(spec).pieces, undefined, octaData(spec).orients);
    return new MixupState(spec);
  }

  clone(): MixupState {
    return new MixupState(
      this.spec,
      this.pieces,
      this.slices,
      this.orients,
      this.poses.map((p) => ({ orient: p.orient })),
      this.reach,
    );
  }

  getOrientationIndex(pieceIdx: number): number {
    return this.poses[pieceIdx].orient;
  }

  getPieceMatrix(pieceIdx: number): Mat3 {
    return this.orients.get(this.poses[pieceIdx].orient);
  }

  worldVertices(pieceIdx: number): Vec3[] {
    const m = this.getPieceMatrix(pieceIdx);
    return this.pieces[pieceIdx].poly.vertices.map((v) => rotateVec3(m, v));
  }

  /** Lowest and highest x, y, z the piece reaches; remembered per orientation. */
  private extents(pieceIdx: number): readonly [Vec3, Vec3] {
    const orient = this.poses[pieceIdx].orient;
    const known = (this.reach[pieceIdx] ??= []);
    let r = known[orient];
    if (!r) {
      const m = this.orients.get(orient);
      const min: [number, number, number] = [Infinity, Infinity, Infinity];
      const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
      for (const v of (this.pieces[pieceIdx].mech ?? this.pieces[pieceIdx].poly).vertices) {
        const w = rotateVec3(m, v);
        for (let a = 0; a < 3; a++) {
          if (w[a] < min[a]) min[a] = w[a];
          if (w[a] > max[a]) max[a] = w[a];
        }
      }
      known[orient] = r = [min, max];
    }
    return r;
  }

  worldCentroid(pieceIdx: number): Vec3 {
    return rotateVec3(this.getPieceMatrix(pieceIdx), this.pieces[pieceIdx].poly.centroid);
  }

  /**
   * Check whether `slice` can legally rotate by `steps` units without straddling cut planes
   * or colliding with stationary pieces at the target angle.
   */
  checkTurn(sliceId: SliceId, steps = 1): TurnCheck {
    const slice = this.sliceMap.get(sliceId);
    if (!slice) {
      return {
        ok: false,
        slice: this.slices[0],
        reason: 'unknown-slice',
        blockers: [],
      };
    }

    if (this.spec.octa) {
      const { depth, pair, moving, still } = this.sweepOcta(slice, this.openWay(sliceId, steps));
      if (depth > (this.spec.play ?? 0)) return { ok: false, slice, reason: 'collision', blockers: pair };
      return { ok: true, slice, movingIndices: moving, stationaryIndices: still };
    }

    const movingIndices: number[] = [];
    const stationaryIndices: number[] = [];
    const blockers: number[] = [];
    const ax = slice.axis;

    const lo: number[] = [];
    const hi: number[] = [];
    for (let i = 0; i < this.pieces.length; i++) {
      const [min, max] = this.extents(i);
      lo.push(min[ax]);
      hi.push(max[ax]);
    }

    for (let i = 0; i < this.pieces.length; i++) {
      // A rigid group (several convex parts) straddles, and moves, as one piece.
      let minC = Infinity;
      let maxC = -Infinity;
      for (const k of this.members[i]) {
        if (lo[k] < minC) minC = lo[k];
        if (hi[k] > maxC) maxC = hi[k];
      }

      let straddles = false;
      const tol = this.spec.straddleTol ?? STRADDLE_EPS;
      for (const cut of slice.cutCoords) {
        if (minC < cut - tol && maxC > cut + tol) {
          straddles = true;
          break;
        }
      }
      if (straddles) {
        blockers.push(i);
        continue;
      }

      // Piece does not straddle cutCoords; classify by centroid / bounds
      const mid = 0.5 * (minC + maxC);
      if (mid >= slice.lo - SLAB_EPS && mid <= slice.hi + SLAB_EPS) {
        movingIndices.push(i);
      } else {
        stationaryIndices.push(i);
      }
    }

    if (blockers.length > 0) {
      return { ok: false, slice, reason: 'straddle', blockers };
    }

    // Swept SAT check across intermediate fractional steps + final angle
    const normSteps = ((steps % slice.stepOrder) + slice.stepOrder) % slice.stepOrder;
    // On these the slabs are the only cuts that turn: a piece wholly inside one cannot meet a piece wholly outside it.
    if (normSteps !== 0 && this.spec.family !== 'sonmum' && this.spec.family !== 'limcube-master' && this.spec.family !== 'sonmum-hybrid') {
      const rot = sliceTurnMat3(slice, steps);
      // stationary pieces are tested against every moving piece: build their world vertices once
      const stationaryVerts = stationaryIndices.map((si) => this.worldVertices(si));
      for (const mi of movingIndices) {
        const mVertsBase = this.worldVertices(mi);
        const mVertsRot = mVertsBase.map((v) => rotateVec3(rot, v));
        const mRot = this.orients.get(this.orients.compose(rot, this.poses[mi].orient));
        const mFaces = this.pieces[mi].poly.faces;
        for (let k = 0; k < stationaryIndices.length; k++) {
          const si = stationaryIndices[k];
          const sVerts = stationaryVerts[k];
          const sRot = this.getPieceMatrix(si);
          if (polyhedraOverlap(mVertsRot, mFaces, mRot, sVerts, this.pieces[si].poly.faces, sRot)) {
            return { ok: false, slice, reason: 'collision', blockers: [mi, si] };
          }
        }
      }
    }

    return { ok: true, slice, movingIndices, stationaryIndices };
  }

  /** Whether a piece of an octahedral Mixup turns with `slice` now. */
  pieceInSlice(pieceIdx: number, slice: SliceSpec): boolean {
    return octaData(this.spec).sweeper.split(slice, (i) => this.getPieceMatrix(i)).moving.includes(pieceIdx);
  }

  /** How deep the pieces of an octahedral Mixup rub during a turn; `full` measures on after it is known to be blocked. */
  sweepOcta(slice: SliceSpec, steps: number, full = false) {
    const n = ((steps % slice.stepOrder) + slice.stepOrder) % slice.stepOrder;
    const half = slice.stepOrder / 2;
    // A half turn keeps its direction: the two ways round pass different pieces.
    const signed = n > half || (n === half && steps < 0) ? n - slice.stepOrder : n;
    return octaData(this.spec).sweeper.sweep(slice, slice.cwSign * signed * slice.stepTicks15 * 15, (i) => this.poses[i].orient, (i) => this.getPieceMatrix(i), full);
  }

  /** The way round to make a turn: `steps`, or for a half turn that is blocked that way, the other way. */
  openWay(sliceId: SliceId, steps: number): number {
    const slice = this.sliceMap.get(sliceId);
    if (!slice || !this.spec.octa || Math.abs(steps) * 2 !== slice.stepOrder) return steps;
    return this.sweepOcta(slice, steps).depth > (this.spec.play ?? 0) ? -steps : steps;
  }

  /** Apply turn unconditionally after checking legality. Throws if blocked. */
  turn(sliceId: SliceId, steps = 1): TurnCheckOk {
    const check = this.checkTurn(sliceId, steps);
    if (!check.ok) {
      throw new Error(`Illegal Mixup turn ${sliceId}(${steps}): ${check.reason}`);
    }
    const rot = sliceTurnMat3(check.slice, steps);
    for (const i of check.movingIndices) {
      this.poses[i] = {
        orient: this.orients.compose(rot, this.poses[i].orient),
      };
    }
    return check;
  }

  tryTurn(sliceId: SliceId, steps = 1): boolean {
    const check = this.checkTurn(sliceId, steps);
    if (!check.ok) return false;
    const rot = sliceTurnMat3(check.slice, steps);
    for (const i of check.movingIndices) {
      this.poses[i] = {
        orient: this.orients.compose(rot, this.poses[i].orient),
      };
    }
    return true;
  }

  legalSlices(): readonly SliceSpec[] {
    return this.slices.filter((s) => this.checkTurn(s.id, 1).ok);
  }

  /**
   * True when all pieces share a single common orientation index (allowing whole-cube reorientation,
   * just like standard twisty-puzzle checkers).
   */
  isSolved(): SolvedCheck {
    if (this.spec.family === 'icosahedral') {
      const wrong = countWrongColors(this.pieces, (i) => this.getPieceMatrix(i));
      return { solved: wrong === 0, misplacedCount: wrong };
    }
    const first = this.poses[0]?.orient ?? 0;
    let misplaced = 0;
    for (let i = 0; i < this.poses.length; i++) {
      if (this.poses[i].orient !== first) misplaced++;
    }
    return { solved: misplaced === 0, misplacedCount: misplaced };
  }
}
