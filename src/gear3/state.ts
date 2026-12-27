import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import {
  CUBE_GROUP,
  EDGE_SLOTS,
  FACE_AXIS,
  type Face,
  PROTO_CENTRE_NORMAL,
  PROTO_CORNER_POS,
  PROTO_EDGE_POS,
  layerOf,
} from './geometry';
import type { Gear3Model } from './model';
import {
  EDGE_RADIAL_FLIP_ORI,
  EDGE_SPIN_MATS,
  type Gear3Move,
  freeQuarterStep,
  gearedHalfStep,
  isMoveGeared,
} from './moves';

export interface Gear3ShapeReport {
  /** Number of geared edges whose cog is tilted out of the flat plane (spin % 3 !== 0). */
  readonly tiltedGears: number;
  /** Number of geared edges flat (spin % 3 === 0) but flipped 180° (spin === 3). */
  readonly flippedGears: number;
  /** Number of pieces displaced from their solved position/orientation (ignoring whole-cube rotation). */
  readonly displacedPieces: number;
}

export interface Gear3MovingParts {
  /** Piece IDs rotating with the outer turning face. */
  readonly layer: number[];
  /** Piece IDs in the parallel middle slice (empty on free non-geared turns!). */
  readonly slice: number[];
  /** True when the turn drives the middle slice & spins its geared edges. */
  readonly geared: boolean;
}

/**
 * Exact discrete state for any puzzle in the Unified 3×3×3 Gear Family.
 *
 *  - `ori[id]` (`0..23`): exact element of CUBE_GROUP taking piece `id`'s prototype to its
 *    current base pose in world coordinates (zero floating-point drift!).
 *  - `spin[edgeIdx]` (`0..5`): discrete 60° spin steps of edge `edgeIdx`'s gear cog relative to
 *    its edge base (right-handed about the edge's outward radial axis; always 0 for non-geared edges).
 */
/** A half turn of the centre prototype (F) about its own axis. */
const HALF_TURN_CENTRE = CUBE_GROUP.indexOf([-1, 0, 0, 0, -1, 0, 0, 0, 1]);

export class Gear3State {
  private constructor(
    readonly model: Gear3Model,
    readonly ori: Uint8Array,
    readonly spin: Uint8Array,
  ) {}

  static solved(model: Gear3Model): Gear3State {
    const ori = new Uint8Array(model.pieces.length);
    for (const p of model.pieces) ori[p.id] = p.homeOri;
    const spin = new Uint8Array(EDGE_SLOTS.length);
    return new Gear3State(model, ori, spin);
  }

  clone(): Gear3State {
    return new Gear3State(this.model, this.ori.slice(), this.spin.slice());
  }

  /** Current world-space position vector (in {-1,0,+1}³) of piece `id`. */
  piecePos(id: number): Vec3 {
    const p = this.model.pieces[id];
    const m = CUBE_GROUP.elements[this.ori[id]];
    if (p.kind === 'corner') return mat3Vec(m, PROTO_CORNER_POS);
    if (p.kind === 'centre') return mat3Vec(m, PROTO_CENTRE_NORMAL);
    return mat3Vec(m, PROTO_EDGE_POS);
  }

  /** World rotation matrix for piece `id`'s base body (corner, centre, or non-rotating edge base). */
  baseMatrix(id: number): Mat3 {
    return CUBE_GROUP.elements[this.ori[id]];
  }

  /**
   * World rotation matrix for an edge's rotating gear cog (edge `edgeIndex`, `0..11`).
   * Because `EDGE_SPIN_MATS[s]` rotates about the UF prototype's outward radial axis (0,1,1)/√2,
   * `M_base * R_spin = R_world_radial * M_base`, keeping the spin strictly coaxial with the current edge!
   */
  cogMatrix(edgeIndex: number): Mat3 {
    const p = this.model.edges[edgeIndex];
    const base = CUBE_GROUP.elements[this.ori[p.id]];
    const s = this.spin[edgeIndex];
    return s === 0 ? base : mat3Mul(base, EDGE_SPIN_MATS[s]);
  }

  /** Check whether a move is physically legal on this model. */
  isMoveLegal(move: Gear3Move): boolean {
    if (move.amount === 0) return false;
    if (!this.model.faceAllowsQuarter[move.face] && move.amount % 2 !== 0) return false;
    return true;
  }

  /** Apply one legal move (geared half-turns or free quarter-turns). */
  apply(move: Gear3Move): void {
    if (!this.isMoveLegal(move)) {
      throw new Error(`Illegal move ${move.face}${move.amount} on ${this.model.spec.name}`);
    }
    const geared = isMoveGeared(move.face, this.model.axisGeared);
    const dir: 1 | -1 = move.amount > 0 ? 1 : -1;
    if (geared) {
      const steps = Math.abs(move.amount) / 2;
      const { outerRot, sliceRot, spinDelta } = gearedHalfStep(move.face, dir);
      for (let s = 0; s < steps; s++) {
        for (const p of this.model.pieces) {
          const lay = layerOf(this.piecePos(p.id), move.face);
          if (lay === 1) {
            this.ori[p.id] = CUBE_GROUP.mul(outerRot, this.ori[p.id]);
          } else if (lay === 0) {
            this.ori[p.id] = CUBE_GROUP.mul(sliceRot, this.ori[p.id]);
            if (p.geared) {
              this.spin[p.edgeIndex] = (this.spin[p.edgeIndex] + spinDelta) % 6;
            }
          }
        }
      }
    } else {
      const steps = Math.abs(move.amount);
      const qRot = freeQuarterStep(move.face, dir);
      for (let s = 0; s < steps; s++) {
        for (const p of this.model.pieces) {
          if (layerOf(this.piecePos(p.id), move.face) === 1) {
            this.ori[p.id] = CUBE_GROUP.mul(qRot, this.ori[p.id]);
          }
        }
      }
    }
  }

  applyAll(moves: readonly Gear3Move[]): this {
    for (const m of moves) this.apply(m);
    return this;
  }

  /** Which pieces move when `face` turns. */
  movingParts(face: Face): Gear3MovingParts {
    const geared = isMoveGeared(face, this.model.axisGeared);
    const layer: number[] = [];
    const slice: number[] = [];
    for (const p of this.model.pieces) {
      const lay = layerOf(this.piecePos(p.id), face);
      if (lay === 1) layer.push(p.id);
      else if (geared && lay === 0) slice.push(p.id);
    }
    return { layer, slice, geared };
  }

  /** Every geared edge cog lies flat with the outer silhouette (no 60°/120° protruding teeth). */
  isFlatShape(): boolean {
    for (const e of this.model.edges) {
      if (e.geared && this.spin[e.edgeIndex] % 3 !== 0) return false;
    }
    return true;
  }

  /** Exact piece-by-piece identity (including global orientation & edge-base orientation). */
  isExactIdentity(): boolean {
    for (const p of this.model.pieces) {
      if (this.ori[p.id] !== p.homeOri) return false;
    }
    for (let i = 0; i < this.spin.length; i++) {
      if (this.spin[i] !== 0) return false;
    }
    return true;
  }

  /**
   * Visually solved up to any rigid whole-cube rotation `R_whole ∈ CUBE_GROUP`!
   *  - Accounts for `supercubeCentres` (exact center rotation required vs face-position-only).
   *  - Accounts for `stickeredEdgeBases` (Ultimate requires unflipped base + spin 0;
   *    standard/Extreme allow flipped base + spin 3 = visually flush unflipped cog!).
   */
  isSolved(): boolean {
    const { spec, corners, centres, edges } = this.model;
    // Anchor global whole-cube rotation from corner 0 (UFR, whose homeOri is 0 = identity), or from an edge where the
    // corners look alike.
    const anchor = spec.lookAlike === 'corners' ? edges[0] : corners[0];
    const wholeInv = CUBE_GROUP.mul(anchor.homeOri, CUBE_GROUP.inv[this.ori[anchor.id]]);

    for (const c of spec.lookAlike === 'corners' ? [] : corners) {
      if (CUBE_GROUP.mul(wholeInv, this.ori[c.id]) !== c.homeOri) return false;
    }

    for (const c of spec.lookAlike === 'centres' ? [] : centres) {
      const rel = CUBE_GROUP.mul(wholeInv, this.ori[c.id]);
      if (spec.supercubeCentres) {
        const same = rel === c.homeOri || (spec.halfTurnCentres && CUBE_GROUP.mul(rel, HALF_TURN_CENTRE) === c.homeOri);
        if (!same) return false;
      } else {
        const n = mat3Vec(CUBE_GROUP.elements[rel], PROTO_CENTRE_NORMAL);
        if (dot(n, c.homePos) < 1 - 1e-6) return false;
      }
    }

    for (const e of edges) {
      const rel = CUBE_GROUP.mul(wholeInv, this.ori[e.id]);
      const sp = this.spin[e.edgeIndex];
      if (!e.geared) {
        if (rel !== e.homeOri) return false;
        continue;
      }
      if (spec.flatGears) {
        if (rel !== e.homeOri && CUBE_GROUP.mul(rel, EDGE_RADIAL_FLIP_ORI) !== e.homeOri) return false;
        continue;
      }
      if (sp % 3 !== 0) return false;
      if (spec.stickeredEdgeBases && spec.lookAlike !== 'centres') {
        if (rel !== e.homeOri || sp !== 0) return false;
      } else {
        const effOri = sp === 3 ? CUBE_GROUP.mul(rel, EDGE_RADIAL_FLIP_ORI) : rel;
        if (effOri !== e.homeOri) return false;
      }
    }
    return true;
  }

  shapeReport(): Gear3ShapeReport {
    let tiltedGears = 0;
    let flippedGears = 0;
    for (const e of this.model.edges) {
      if (!e.geared) continue;
      const sp = this.spin[e.edgeIndex];
      if (sp % 3 !== 0) tiltedGears++;
      else if (sp === 3) flippedGears++;
    }

    const wholeInv = CUBE_GROUP.inv[this.ori[this.model.corners[0].id]];
    let displacedPieces = 0;
    for (const p of this.model.pieces) {
      const rel = CUBE_GROUP.mul(wholeInv, this.ori[p.id]);
      if (p.kind === 'corner') {
        if (rel !== p.homeOri) displacedPieces++;
      } else if (p.kind === 'centre') {
        if (this.model.spec.supercubeCentres) {
          if (rel !== p.homeOri) displacedPieces++;
        } else {
          const n = mat3Vec(CUBE_GROUP.elements[rel], PROTO_CENTRE_NORMAL);
          if (dot(n, p.homePos) < 1 - 1e-6) displacedPieces++;
        }
      } else {
        const sp = this.spin[p.edgeIndex];
        if (!p.geared) {
          if (rel !== p.homeOri) displacedPieces++;
        } else if (this.model.spec.stickeredEdgeBases) {
          if (rel !== p.homeOri || sp !== 0) displacedPieces++;
        } else if (sp % 3 !== 0) {
          displacedPieces++;
        } else {
          const eff = sp === 3 ? CUBE_GROUP.mul(rel, EDGE_RADIAL_FLIP_ORI) : rel;
          if (eff !== p.homeOri) displacedPieces++;
        }
      }
    }
    return { tiltedGears, flippedGears, displacedPieces };
  }

  /** Axis name of the slice driven by `face` (if geared). */
  sliceAxisOf(face: Face): 'X' | 'Y' | 'Z' | null {
    return isMoveGeared(face, this.model.axisGeared) ? FACE_AXIS[face] : null;
  }

  key(): string {
    return `${Array.from(this.ori).join(',')}|${Array.from(this.spin).join(',')}`;
  }

  equals(other: Gear3State): boolean {
    return this.key() === other.key();
  }
}
