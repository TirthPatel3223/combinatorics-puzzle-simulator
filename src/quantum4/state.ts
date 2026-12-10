import { type Mat3, type Vec3, IDENTITY3, mat3Mul } from '../puzzle/vec';
import {
  type AxisId,
  CUT_D,
  EDGE_ORDER,
  type EdgeId,
  FACE_ORDER,
  type FaceId,
  STRADDLE_TOL,
} from './config';
import { EDGES, FACES, axisNormal, isEdgeId } from './geometry';
import {
  EDGE_STOP_RADIANS,
  type EdgeStop,
  OrientationTable,
  edgeTurnMat3,
  faceTurnMat3,
  rotateVec3,
} from './orient';
import { QUANTUM_PIECES, type QuantumPiece } from './pieces';

export type QuantumMove =
  | {
      readonly kind: 'face';
      readonly axis: FaceId;
      /** Signed integer in `{-3, -2, -1, 1, 2, 3, 4}` representing multiples of 45° CW looking at `axis`. */
      readonly steps: number;
    }
  | {
      readonly kind: 'edge';
      readonly axis: EdgeId;
      readonly stop: EdgeStop;
    };

export interface TurnCheckResult {
  readonly ok: boolean;
  readonly reason?: 'straddle';
  readonly moving: readonly number[];
  readonly straddlers: readonly number[];
}

export function normalizeFaceSteps(steps: number): number {
  const r = ((Math.round(steps) % 8) + 8) % 8;
  if (r === 0) return 0;
  return r > 4 ? r - 8 : r;
}

export function invertEdgeStop(stop: EdgeStop): EdgeStop {
  switch (stop) {
    case '1+':
      return '1-';
    case '1-':
      return '1+';
    case 'q+':
      return 'q-';
    case 'q-':
      return 'q+';
    case '2+':
      return '2-';
    case '2-':
      return '2+';
    case '2':
      return '2';
  }
}

export function invertMove(m: QuantumMove): QuantumMove {
  if (m.kind === 'face') {
    const s = normalizeFaceSteps(m.steps);
    return { kind: 'face', axis: m.axis, steps: s === 4 ? 4 : -s };
  }
  return { kind: 'edge', axis: m.axis, stop: invertEdgeStop(m.stop) };
}

export function moveAngleRad(m: QuantumMove): number {
  return m.kind === 'face' ? (m.steps * Math.PI) / 4 : EDGE_STOP_RADIANS[m.stop];
}

export function moveMatrix(m: QuantumMove): Mat3 {
  const n = axisNormal(m.axis);
  return m.kind === 'face' ? faceTurnMat3(m.steps, n) : edgeTurnMat3(m.stop, n);
}

function projectBounds(
  samples: readonly Vec3[],
  mat: Mat3,
  axis: Vec3,
): readonly [number, number] {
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

const STAYS = 1;
const TURNS = 2;
const STRADDLES = 3;
const AXIS_INDEX = new Map<AxisId, number>([...FACE_ORDER, ...EDGE_ORDER].map((a, i) => [a, i]));

/**
 * Which side of each cut every piece lies on, remembered per orientation (a piece's side depends on
 * nothing else), so the many turn checks of a scramble cost a table lookup. 0 means not computed yet.
 */
const SIDES = new WeakMap<OrientationTable, Uint8Array[]>();

export class QuantumState {
  readonly pieces: readonly QuantumPiece[];
  readonly orients: Int32Array;
  readonly table: OrientationTable;

  constructor(
    pieces: readonly QuantumPiece[] = QUANTUM_PIECES,
    orients?: Int32Array,
    table?: OrientationTable,
  ) {
    this.pieces = pieces;
    this.orients = orients ?? new Int32Array(pieces.length);
    this.table = table ?? new OrientationTable();
  }

  clone(): QuantumState {
    return new QuantumState(this.pieces, this.orients.slice(), this.table);
  }

  orientation(pieceId: number): Mat3 {
    return this.table.get(this.orients[pieceId]);
  }

  /**
   * Check whether a slice turn around `axis` (6 faces or 12 edges) is physically unblocked.
   *
   * Since every plane cut satisfies `n · x = CUT_D` and a turn rotates around `n` (preserving `n · x`
   * along the entire sweep), zero straddling across `CUT_D +- STRADDLE_TOL` is both necessary and
   * sufficient for collision-free rotation to any stop angle.
   */
  checkTurn(axis: AxisId): TurnCheckResult {
    const sideOf = this.sideLookup(axis);
    const moving: number[] = [];
    const straddlers: number[] = [];

    for (let i = 0; i < this.pieces.length; i++) {
      const side = sideOf(i);
      if (side === TURNS) moving.push(i);
      else if (side === STRADDLES) straddlers.push(i);
    }

    if (straddlers.length > 0) {
      return { ok: false, reason: 'straddle', moving, straddlers };
    }
    return { ok: true, moving, straddlers: [] };
  }

  canTurn(axis: AxisId): boolean {
    const sideOf = this.sideLookup(axis);
    for (let i = 0; i < this.pieces.length; i++) if (sideOf(i) === STRADDLES) return false;
    return true;
  }

  /** Which side of `axis`'s cut each piece lies on in its present orientation. */
  private sideLookup(axis: AxisId): (piece: number) => number {
    const n = axisNormal(axis);
    const axisIndex = AXIS_INDEX.get(axis)!;
    let byOrient = SIDES.get(this.table);
    if (!byOrient) SIDES.set(this.table, (byOrient = []));

    return (i) => {
      const orient = this.orients[i];
      const sides = (byOrient[orient] ??= new Uint8Array(this.pieces.length * AXIS_INDEX.size));
      const key = i * AXIS_INDEX.size + axisIndex;
      let side = sides[key];
      if (side === 0) {
        const [minP, maxP] = projectBounds(this.pieces[i].samples, this.table.get(orient), n);
        side = minP > CUT_D - STRADDLE_TOL ? TURNS : maxP > CUT_D + STRADDLE_TOL ? STRADDLES : STAYS;
        sides[key] = side;
      }
      return side;
    };
  }

  unlockedFaces(): FaceId[] {
    return FACE_ORDER.filter((f) => this.canTurn(f));
  }

  unlockedEdges(): EdgeId[] {
    return EDGE_ORDER.filter((e) => this.canTurn(e));
  }

  blockedAxes(): Set<AxisId> {
    const blocked = new Set<AxisId>();
    for (const f of FACE_ORDER) if (!this.canTurn(f)) blocked.add(f);
    for (const e of EDGE_ORDER) if (!this.canTurn(e)) blocked.add(e);
    return blocked;
  }

  apply(move: QuantumMove): QuantumState {
    const check = this.checkTurn(move.axis);
    if (!check.ok) return this.clone();
    const next = this.clone();
    const rot = this.table.intern(moveMatrix(move));
    for (const id of check.moving) {
      next.orients[id] = this.table.compose(rot, this.orients[id]);
    }
    return next;
  }

  /** Apply in-place when building multi-step scramble chains cleanly. */
  applyMut(move: QuantumMove): TurnCheckResult {
    const check = this.checkTurn(move.axis);
    if (!check.ok) return check;
    const rot = this.table.intern(moveMatrix(move));
    for (const id of check.moving) {
      this.orients[id] = this.table.compose(rot, this.orients[id]);
    }
    return check;
  }

  /** Number of surface pieces extending outside the solved [-1, 1]^3 cube envelope. */
  protruding(): number {
    let count = 0;
    for (const p of this.pieces) {
      if (!p.surface) continue;
      const m = this.orientation(p.id);
      let out = false;
      for (const s of p.samples) {
        const q = rotateVec3(m, s);
        if (Math.abs(q[0]) > 1.02 || Math.abs(q[1]) > 1.02 || Math.abs(q[2]) > 1.02) {
          out = true;
          break;
        }
      }
      if (out) count++;
    }
    return count;
  }

  isCubeShape(): boolean {
    return this.protruding() === 0;
  }

  /** True when every sticker-bearing piece has its stickers aligned to uniform per-face solved colors (modulo whole-cube rotation). */
  isSolved(): boolean {
    if (!this.isCubeShape()) return false;
    const faceColor = new Map<FaceId, number>();
    for (const p of this.pieces) {
      if (!p.surface) continue;
      const m = this.orientation(p.id);
      for (const st of p.stickers) {
        const wn = rotateVec3(m, st.normal);
        let bestFace: FaceId | null = null;
        let bestDot = 0.99;
        for (const f of FACE_ORDER) {
          const fn = FACES[f].normal;
          const d = wn[0] * fn[0] + wn[1] * fn[1] + wn[2] * fn[2];
          if (d > bestDot) {
            bestDot = d;
            bestFace = f;
          }
        }
        if (!bestFace) return false;
        const cId = FACE_ORDER.indexOf(st.face);
        const existing = faceColor.get(bestFace);
        if (existing === undefined) {
          faceColor.set(bestFace, cId);
        } else if (existing !== cId) {
          return false;
        }
      }
    }
    return faceColor.size === 6;
  }

  /** Helper: test whether applying `rot` to moving piece matrices keeps exact identity modulo global rotation. */
  surfaceDisplacementCount(ref: QuantumState): number {
    let moved = 0;
    for (const p of this.pieces) {
      if (!p.surface) continue;
      if (this.orients[p.id] !== ref.orients[p.id]) moved++;
    }
    return moved;
  }
}

export function edgeJumbleNextStop(stop: EdgeStop, ccw: boolean): EdgeStop {
  const order: readonly EdgeStop[] = ['1+', 'q+', '2+', '2', '2-', 'q-', '1-'];
  const idx = order.indexOf(stop);
  return ccw ? order[(idx + order.length - 1) % order.length] : order[(idx + 1) % order.length];
}

export function makeFaceMove(axis: FaceId, steps: number): QuantumMove | null {
  const norm = normalizeFaceSteps(steps);
  if (norm === 0) return null;
  return { kind: 'face', axis, steps: norm };
}

export function makeEdgeMove(axis: EdgeId, stop: EdgeStop): QuantumMove {
  return { kind: 'edge', axis, stop };
}

export { isEdgeId, EDGES, mat3Mul, IDENTITY3 };
