import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul } from '../puzzle/vec';
import { FACE_IDS, type FaceId } from './config';
import {
  CORNERS,
  FACE_NORMAL,
  ORIENTATION_TABLE,
  type TurnName,
  cornerOfTurn,
  isSkewbTurn,
} from './geometry';
import type { PolarisModel, PolarisPiece } from './pieces';

/**
 * Exact, drift-free state of the MFJS MeiLong Polaris Cube.
 *
 * Each of the 38 pieces stores an integer index `orient[i]` into `ORIENTATION_TABLE` (120 exact
 * orientations: 24 cube rotations O plus 4*24 = 96 skewed orientations R_60(d_k)*O).
 *
 * World transform of piece i = ORIENTATION_TABLE.get(orient[i]) · pieces[i].home.
 */

export interface Turn {
  readonly turn: TurnName;
  /** Signed rotation angle in radians (right-handed about the corner's outward axis). */
  readonly angle: number;
  /** Quarter/sixth step count for exact integer group closure: ±1, ±2, ±3 (multiples of 60°). */
  readonly steps60: number;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Piece indices that turn (for Skewb when blocked: pieces on the turning side). */
  readonly moving: readonly number[];
  /** Piece indices straddling the Skewb cut (empty when ok). */
  readonly blockers: readonly number[];
  /** Corner indices (0..7) whose pieces are blocking this Skewb turn. */
  readonly blockingCorners: readonly number[];
}

const TOL = 1e-4;
const RAD_60 = Math.PI / 3;

export class PolarisState {
  readonly orient: Int32Array;
  private readonly mats: Array<Mat3 | null>;

  constructor(
    readonly model: PolarisModel,
    orient?: Int32Array,
  ) {
    this.orient = orient ?? new Int32Array(model.pieces.length);
    this.mats = new Array(model.pieces.length).fill(null);
  }

  static solved(model: PolarisModel): PolarisState {
    return new PolarisState(model);
  }

  clone(): PolarisState {
    return new PolarisState(this.model, this.orient.slice());
  }

  equals(other: PolarisState): boolean {
    return this.orient.every((g, i) => g === other.orient[i]);
  }

  /**
   * True when every piece is visually in the solved state:
   * - Every Star Center has its sticker facing its own face (4-fold center rotation around its face normal is allowed!).
   * - Every Corner and Edge is at its home transform (or for edges: its two stickers match its solved faces).
   */
  isSolved(): boolean {
    // 1. Must be in cube shape (all orientations in O, i.e., id < 24)
    for (let i = 0; i < this.orient.length; i++) {
      if (this.orient[i] >= 24) return false;
    }
    // 2. Centers: local 'F' (+z) mapped through orient[i] * home must match home's world face normal!
    for (const id of this.model.centerIds) {
      if (this.orient[id] === 0) continue;
      const m = this.matrix(id);
      const home = this.model.pieces[id].home;
      // local F is [0, 0, 1] -> columns 2 of m and home!
      if (Math.abs(m[2] - home[2]) + Math.abs(m[5] - home[5]) + Math.abs(m[8] - home[8]) > 1e-4) {
        return false;
      }
    }
    // 3. Corners & Edges: each piece's world transform must equal its home (orient === 0).
    for (const id of this.model.cornerIds) {
      if (this.orient[id] !== 0) return false;
    }
    for (const id of this.model.edgeIds) {
      if (this.orient[id] !== 0) return false;
    }
    return true;
  }

  /** True when all 8 corners sit in cube shape (0° mod 120°, i.e., every orientation id < 24). */
  isCubeShape(): boolean {
    for (let i = 0; i < this.orient.length; i++) {
      if (this.orient[i] >= 24) return false;
    }
    return true;
  }

  /** True when all 4 Skewb axes are unlocked (every corner cap sits at 60° mod 120°). */
  isSkewbReady(): boolean {
    for (const c of CORNERS) {
      if (!this.canTurn(c.name)) return false;
    }
    return true;
  }

  /** World transform of piece i = orient · home. */
  matrix(i: number): Mat3 {
    let m = this.mats[i];
    if (!m) {
      m = mat3Mul(ORIENTATION_TABLE.get(this.orient[i]), this.model.pieces[i].home);
      this.mats[i] = m;
    }
    return m;
  }

  /** World position of a prototype-frame point on piece i. */
  private worldPoint(i: number, p: Vec3): Vec3 {
    const m = this.matrix(i);
    return [
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
      m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
      m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
    ];
  }

  /** Which corner cap (0..7) a piece belongs to right now (corners & edges only). */
  cornerSeatOf(i: number): number {
    const p = this.model.pieces[i];
    if (p.kind === 'center') return -1;
    // Check centroid of samples: always lies cleanly in one octant (sx*x > 0, sy*y > 0, sz*z > 0).
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const pt of p.samples) {
      const w = this.worldPoint(i, pt);
      sx += w[0];
      sy += w[1];
      sz += w[2];
    }
    for (const c of CORNERS) {
      if (sx * c.sign[0] > 0 && sy * c.sign[1] > 0 && sz * c.sign[2] > 0) return c.id;
    }
    return -1;
  }

  /** Is corner cap `ci` currently rotated by 60° mod 120° (skewed) or 0° mod 120° (cube-aligned)? */
  isCornerSkewed(ci: number): boolean {
    for (const id of this.model.cornerIds) {
      if (this.cornerSeatOf(id) === ci) return this.orient[id] >= 24;
    }
    return false;
  }

  /** Check legality and moving pieces for either a corner twist (lowercase) or Skewb turn (uppercase). */
  turnCheck(turn: TurnName): TurnCheck {
    const corner = cornerOfTurn(turn);
    if (!isSkewbTurn(turn)) {
      // Corner cap twist: moves the 4 pieces currently inside corner cap `corner.id`
      const moving: number[] = [];
      for (let i = 0; i < this.model.pieces.length; i++) {
        if (this.model.pieces[i].kind === 'center') continue;
        if (this.cornerSeatOf(i) === corner.id) moving.push(i);
      }
      return { ok: moving.length === 4, moving, blockers: [], blockingCorners: [] };
    }

    // Skewb half turn: plane sign · x = 0
    const n = corner.sign;
    const moving: number[] = [];
    const blockers: number[] = [];
    const blockerSeatSet = new Set<number>();

    for (let i = 0; i < this.model.pieces.length; i++) {
      const piece = this.model.pieces[i];
      let hasPos = false;
      let hasNeg = false;
      for (const s of piece.samples) {
        const d = dot(this.worldPoint(i, s), n);
        if (d > TOL) hasPos = true;
        else if (d < -TOL) hasNeg = true;
      }
      if (hasPos && hasNeg) {
        blockers.push(i);
        const seat = this.cornerSeatOf(i);
        if (seat >= 0) blockerSeatSet.add(seat);
      } else if (hasPos) {
        moving.push(i);
      }
    }

    return {
      ok: blockers.length === 0,
      moving,
      blockers,
      blockingCorners: [...blockerSeatSet].sort((a, b) => a - b),
    };
  }

  canTurn(turn: TurnName): boolean {
    return this.turnCheck(turn).ok;
  }

  freeTurns(): TurnName[] {
    const out: TurnName[] = [];
    for (const c of CORNERS) out.push(c.twistName);
    for (const c of CORNERS) if (this.canTurn(c.name)) out.push(c.name);
    return out;
  }

  /** Apply a turn (mutating this state). Throws if illegal. */
  apply(t: Turn): void {
    const check = this.turnCheck(t.turn);
    if (!check.ok) {
      throw new Error(`Illegal turn ${t.turn}: blocked by ${check.blockingCorners.map((c) => CORNERS[c].name).join(', ')}`);
    }
    const steps = ((t.steps60 % 6) + 6) % 6;
    if (steps === 0) return;
    const corner = cornerOfTurn(t.turn);
    const genKey = `${corner.id}:${steps}`;
    const rot = axisAngleMat3(corner.axis, steps * RAD_60);
    const tbl = ORIENTATION_TABLE.applyGenerator(genKey, rot);
    for (const i of check.moving) {
      const next = tbl[this.orient[i]];
      if (next < 0) throw new Error(`Orientation group closure failure on piece ${i} for ${genKey}`);
      this.orient[i] = next;
      this.mats[i] = null;
    }
  }

  /** Number of displaced pieces (counting centers that moved off their face, plus corners & edges not at home). */
  displacedCount(): number {
    let n = 0;
    for (const id of this.model.centerIds) {
      const m = this.matrix(id);
      const h = this.model.pieces[id].home;
      if (Math.abs(m[2] - h[2]) + Math.abs(m[5] - h[5]) + Math.abs(m[8] - h[8]) > 1e-4) n++;
    }
    for (const id of this.model.cornerIds) {
      if (this.orient[id] !== 0) n++;
    }
    for (const id of this.model.edgeIds) {
      if (this.orient[id] !== 0) n++;
    }
    return n;
  }

  /** How many of the 24 edge triangles are NOT currently at their solved home slot. */
  unsolvedEdges(): number {
    let n = 0;
    for (const id of this.model.edgeIds) {
      if (this.orient[id] !== 0) n++;
    }
    return n;
  }

  /** Helper: current face color seen at world face normal of a piece's sample, or piece's own home color on face. */
  pieceWorldStickers(piece: PolarisPiece): Array<{ face: FaceId; color: FaceId }> {
    const m = this.matrix(piece.id);
    const out: Array<{ face: FaceId; color: FaceId }> = [];
    for (const s of piece.stickers) {
      const ln = FACE_NORMAL[s.localFace];
      const wn: Vec3 = [
        m[0] * ln[0] + m[1] * ln[1] + m[2] * ln[2],
        m[3] * ln[0] + m[4] * ln[1] + m[5] * ln[2],
        m[6] * ln[0] + m[7] * ln[1] + m[8] * ln[2],
      ];
      for (const f of FACE_IDS) {
        const fn = FACE_NORMAL[f];
        if (fn[0] * wn[0] + fn[1] * wn[1] + fn[2] * wn[2] > 0.99) {
          out.push({ face: f, color: s.color });
          break;
        }
      }
    }
    return out;
  }
}
