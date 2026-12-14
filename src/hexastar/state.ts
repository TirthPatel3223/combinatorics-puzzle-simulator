import { OrientationTable, rotateVec3 } from '../quantum4/orient';
import { type Mat3, type Vec3, axisAngleMat3 } from '../puzzle/vec';
import { CORE_RADIUS, FACE_COLORS, OUTER_FACES, STRADDLE_TOL, Z_HALF, APOTHEM } from './config';
import { AXES, AXIS_ORDER, type AxisId, outerFaceOf } from './geometry';
import { HEX_PIECES, type HexPiece } from './pieces';

/** A turn of one part by a multiple of 30 degrees (clockwise seen from outside the part, positive). */
export interface HexMove {
  readonly axis: AxisId;
  /** Signed number of 30-degree steps, in -6..6 without 0 (6 and -6 are the same half turn: 6). */
  readonly steps: number;
}

export const STEP_DEG = 30;

export function normalizeSteps(steps: number): number {
  const r = ((Math.round(steps) % 12) + 12) % 12;
  if (r === 0) return 0;
  return r > 6 ? r - 12 : r;
}

export function invertMove(m: HexMove): HexMove {
  const s = normalizeSteps(m.steps);
  return { axis: m.axis, steps: s === 6 ? 6 : -s };
}

export function moveAngleRad(m: HexMove): number {
  return (m.steps * STEP_DEG * Math.PI) / 180;
}

/** Exact-as-possible rotation: multiples of 30 degrees use closed-form sines and cosines. */
export function moveMatrix(m: HexMove): Mat3 {
  const n = AXES[m.axis].normal;
  return axisAngleMat3(n, -moveAngleRad(m));
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly reason?: 'straddle';
  readonly moving: readonly number[];
  readonly straddlers: readonly number[];
}

const STAYS = 1;
const TURNS = 2;
const STRADDLES = 3;
const AXIS_INDEX = new Map<AxisId, number>(AXIS_ORDER.map((a, i) => [a, i]));

/** Side of each cut per piece, remembered per orientation (0 = not computed yet). */
const SIDES = new WeakMap<OrientationTable, Uint8Array[]>();

/**
 * Where the plane `n . x = d` stands against a piece in orientation `m`: all of its shell beyond the
 * plane (TURNS), all behind it (STAYS), or cut through it (STRADDLES). Only the part outside the
 * hollow core counts, since the real pieces are thin shells on rails.
 */
function classify(piece: HexPiece, m: Mat3, n: Vec3, d: number): number {
  const vs = piece.verts;
  const k = vs.length;
  const px = new Float64Array(k);
  const py = new Float64Array(k);
  const pz = new Float64Array(k);
  const s = new Float64Array(k);
  let min = Infinity;
  let max = -Infinity;
  let outerSum = 0;
  let outerCount = 0;
  for (let i = 0; i < k; i++) {
    const v = rotateVec3(m, vs[i]);
    px[i] = v[0];
    py[i] = v[1];
    pz[i] = v[2];
    s[i] = n[0] * v[0] + n[1] * v[1] + n[2] * v[2] - d;
    if (s[i] < min) min = s[i];
    if (s[i] > max) max = s[i];
    if (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] > CORE_RADIUS * CORE_RADIUS) {
      outerSum += s[i];
      outerCount++;
    }
  }
  if (min > -STRADDLE_TOL) return TURNS;
  if (max < STRADDLE_TOL) return STAYS;

  // The plane cuts the piece. It only matters if the cut surface reaches outside the core.
  const core2 = CORE_RADIUS * CORE_RADIUS;
  let reach = false;
  for (let i = 0; i < k && !reach; i++) {
    if (Math.abs(s[i]) <= STRADDLE_TOL && px[i] * px[i] + py[i] * py[i] + pz[i] * pz[i] > core2) reach = true;
  }
  for (let e = 0; e < piece.edges.length && !reach; e++) {
    const [a, b] = piece.edges[e];
    const sa = s[a];
    const sb = s[b];
    if (!((sa < -STRADDLE_TOL && sb > STRADDLE_TOL) || (sa > STRADDLE_TOL && sb < -STRADDLE_TOL))) continue;
    const t = sa / (sa - sb);
    const x = px[a] + (px[b] - px[a]) * t;
    const y = py[a] + (py[b] - py[a]) * t;
    const z = pz[a] + (pz[b] - pz[a]) * t;
    if (x * x + y * y + z * z > core2) reach = true;
  }
  if (reach) return STRADDLES;
  // cut only inside the hollow: the piece goes with its outer shell
  return outerCount > 0 && outerSum / outerCount > 0 ? TURNS : STAYS;
}

export class HexState {
  readonly pieces: readonly HexPiece[];
  readonly orients: Int32Array;
  readonly table: OrientationTable;

  constructor(pieces: readonly HexPiece[] = HEX_PIECES, orients?: Int32Array, table?: OrientationTable) {
    this.pieces = pieces;
    this.orients = orients ?? new Int32Array(pieces.length);
    this.table = table ?? new OrientationTable();
  }

  clone(): HexState {
    return new HexState(this.pieces, this.orients.slice(), this.table);
  }

  orientation(pieceId: number): Mat3 {
    return this.table.get(this.orients[pieceId]);
  }

  /** Cached side of axis `axis` (its lower plane, or the upper plane of the middle slice). */
  private side(pieceId: number, axis: AxisId, which: 0 | 1): number {
    let byOrient = SIDES.get(this.table);
    if (!byOrient) SIDES.set(this.table, (byOrient = []));
    const orient = this.orients[pieceId];
    const stride = AXIS_ORDER.length * 2;
    const sides = (byOrient[orient] ??= new Uint8Array(this.pieces.length * stride));
    const key = pieceId * stride + AXIS_INDEX.get(axis)! * 2 + which;
    let v = sides[key];
    if (v === 0) {
      const a = AXES[axis];
      const d = which === 0 ? a.lo : a.hi;
      v = classify(this.pieces[pieceId], this.table.get(orient), a.normal, d);
      sides[key] = v;
    }
    return v;
  }

  /** Moving, straddling pieces for a turn of `axis`. */
  checkTurn(axis: AxisId): TurnCheck {
    const moving: number[] = [];
    const straddlers: number[] = [];
    const slice = Number.isFinite(AXES[axis].hi);
    for (let i = 0; i < this.pieces.length; i++) {
      const lo = this.side(i, axis, 0);
      if (lo === STRADDLES) {
        straddlers.push(i);
        continue;
      }
      if (!slice) {
        if (lo === TURNS) moving.push(i);
        continue;
      }
      const hi = this.side(i, axis, 1);
      if (hi === STRADDLES) {
        straddlers.push(i);
        continue;
      }
      // between the two planes: beyond the lower and behind the upper one
      if (lo === TURNS && hi === STAYS) moving.push(i);
    }
    if (straddlers.length > 0) return { ok: false, reason: 'straddle', moving, straddlers };
    return { ok: true, moving, straddlers: [] };
  }

  canTurn(axis: AxisId): boolean {
    return this.checkTurn(axis).ok;
  }

  applyMut(move: HexMove): TurnCheck {
    const check = this.checkTurn(move.axis);
    if (!check.ok) return check;
    const rot = this.table.intern(moveMatrix(move));
    for (const id of check.moving) this.orients[id] = this.table.compose(rot, this.orients[id]);
    return check;
  }

  apply(move: HexMove): HexState {
    const next = this.clone();
    next.applyMut(move);
    return next;
  }

  unlockedAxes(): AxisId[] {
    return AXIS_ORDER.filter((a) => this.canTurn(a));
  }

  blockedAxes(): Set<AxisId> {
    return new Set(AXIS_ORDER.filter((a) => !this.canTurn(a)));
  }

  /** Surface pieces with a vertex outside the solid prism. */
  protruding(): number {
    const tol = 0.02;
    let count = 0;
    for (const p of this.pieces) {
      const m = this.orientation(p.id);
      let out = false;
      for (const v of p.verts) {
        const q = rotateVec3(m, v);
        if (Math.abs(q[2]) > Z_HALF + tol) {
          out = true;
          break;
        }
        for (let k = 0; k < 6; k++) {
          const a = ((30 + 60 * k) * Math.PI) / 180;
          if (q[0] * Math.cos(a) + q[1] * Math.sin(a) > APOTHEM + tol) {
            out = true;
            break;
          }
        }
        if (out) break;
      }
      if (out) count++;
    }
    return count;
  }

  isPrismShape(): boolean {
    return this.protruding() === 0;
  }

  /** Every outer face of the prism shows one colour only (and the shape is the prism). */
  isSolved(): boolean {
    if (!this.isPrismShape()) return false;
    const seen = new Map<string, number>();
    for (const p of this.pieces) {
      const m = this.orientation(p.id);
      for (const st of p.stickers) {
        const wn = rotateVec3(m, st.normal);
        const face = outerFaceOf(wn);
        if (!face) return false;
        const colour = OUTER_FACES.indexOf(st.face);
        const prev = seen.get(face);
        if (prev === undefined) seen.set(face, colour);
        else if (prev !== colour) return false;
      }
    }
    return seen.size === OUTER_FACES.length;
  }

  /** Pieces not in their solved orientation. */
  movedCount(): number {
    let n = 0;
    for (let i = 0; i < this.orients.length; i++) if (this.orients[i] !== 0) n++;
    return n;
  }
}

export { FACE_COLORS };
