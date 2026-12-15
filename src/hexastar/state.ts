import { OrientationTable, rotateVec3 } from '../quantum4/orient';
import { aligningTurn } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul } from '../puzzle/vec';
import { APOTHEM, CORE_RADIUS, CUT_B, FACE_COLORS, OUTER_FACES, STRADDLE_TOL, Z_HALF } from './config';
import {
  AXES,
  AXIS_ORDER,
  type AxisId,
  HALF_ORDER,
  type HalfId,
  SLICE_ORDER,
  type SliceId,
  isSliceId,
  outerFaceOf,
} from './geometry';
import { HEX_PIECES, type HexPiece } from './pieces';

/**
 * A turn of one half (`B1`..`B12`) or middle slice (`M1`..`M6`).
 * `angleRad` is the signed clockwise turn angle seen from outside `AXES[axis].normal` (+ CW, - CCW).
 */
export interface HexMove {
  readonly axis: AxisId;
  readonly angleRad: number;
}

export function invertMove(m: HexMove): HexMove {
  return { axis: m.axis, angleRad: -m.angleRad };
}

export function moveAngleRad(m: HexMove): number {
  return m.angleRad;
}

export function moveMatrix(m: HexMove): Mat3 {
  return axisAngleMat3(AXES[m.axis].normal, -m.angleRad);
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly reason?: 'straddle';
  readonly moving: readonly number[];
  readonly straddlers: readonly number[];
}

/** An exact alignment angle where turning `axis` unlocks at least one other cut plane. */
export interface HexStop {
  readonly axis: AxisId;
  /** Signed clockwise angle in radians (+ for CW, - for CCW). */
  readonly angleRad: number;
  /** Other halves (`B1..B12`) that newly align / unlock at this stop. */
  readonly unlocks: readonly HalfId[];
  /** Total number of free halves (`B1..B12`) at this stop (including the axis's own pair). */
  readonly freeHalves: number;
}

const STAYS = 1;
const TURNS = 2;
const STRADDLES = 3;
const TWO_PI = 2 * Math.PI;
/** Angular probe offset (~1.15 deg) to distinguish isolated alignments from always-clear cuts. */
const PROBE_RAD = 0.02;

const HALF_INDEX = new Map<HalfId, number>(HALF_ORDER.map((h, i) => [h, i]));

/** Cached classification of each piece against each of the 12 primary B planes, per orientation id. */
const SIDES = new WeakMap<OrientationTable, Uint8Array[]>();

/**
 * Where the plane `n . x = CUT_B` stands against a piece in orientation `m`: all of its outer shell
 * beyond the plane (TURNS), all behind it (STAYS), or cut through it (STRADDLES). Only the part
 * outside the hollow core (`CORE_RADIUS`) counts, since real pieces are thin shells on rails.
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
  const core2 = CORE_RADIUS * CORE_RADIUS;
  for (let i = 0; i < k; i++) {
    const v = rotateVec3(m, vs[i]);
    px[i] = v[0];
    py[i] = v[1];
    pz[i] = v[2];
    s[i] = n[0] * v[0] + n[1] * v[1] + n[2] * v[2] - d;
    if (s[i] < min) min = s[i];
    if (s[i] > max) max = s[i];
    if (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] > core2) {
      outerSum += s[i];
      outerCount++;
    }
  }
  if (min > -STRADDLE_TOL) return TURNS;
  if (max < STRADDLE_TOL) return STAYS;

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

  /** Cached side of primary half cut `half` (plane `normal . x = CUT_B`) for piece `pieceId`. */
  private halfSide(pieceId: number, half: HalfId): number {
    let byOrient = SIDES.get(this.table);
    if (!byOrient) SIDES.set(this.table, (byOrient = []));
    const orient = this.orients[pieceId];
    const stride = HALF_ORDER.length;
    const sides = (byOrient[orient] ??= new Uint8Array(this.pieces.length * stride));
    const key = pieceId * stride + HALF_INDEX.get(half)!;
    let v = sides[key];
    if (v === 0) {
      const a = AXES[half];
      v = classify(this.pieces[pieceId], this.table.get(orient), a.normal, CUT_B);
      sides[key] = v;
    }
    return v;
  }

  /** Moving and straddling pieces for a turn of `axis` (half `B1..B12` or slice `M1..M6`). */
  checkTurn(axis: AxisId): TurnCheck {
    const moving: number[] = [];
    const straddlers: number[] = [];
    if (!isSliceId(axis)) {
      for (let i = 0; i < this.pieces.length; i++) {
        const s = this.halfSide(i, axis);
        if (s === STRADDLES) straddlers.push(i);
        else if (s === TURNS) moving.push(i);
      }
    } else {
      const { pairHalfA, pairHalfB } = AXES[axis];
      for (let i = 0; i < this.pieces.length; i++) {
        const sa = this.halfSide(i, pairHalfA);
        const sb = this.halfSide(i, pairHalfB);
        if (sa === STRADDLES || sb === STRADDLES) {
          straddlers.push(i);
        } else if (sa === STAYS && sb === STAYS) {
          // strictly between the two parallel planes (-CUT_B < n . x < +CUT_B)
          moving.push(i);
        }
      }
    }
    if (straddlers.length > 0) return { ok: false, reason: 'straddle', moving, straddlers };
    return { ok: true, moving, straddlers: [] };
  }

  canTurn(axis: AxisId): boolean {
    return this.checkTurn(axis).ok;
  }

  /**
   * Dynamically discover every cut-alignment stop for turning `axis` in direction `dir`
   * (+1 = clockwise, -1 = anticlockwise, seen from outside `AXES[axis].normal`), nearest first.
   *
   * A stop is an exact angle where cut planes carried by the turning pieces land on one or more
   * of the 12 primary dipyramid cut planes `B1..B12`, unlocking those axes (and their slices) in
   * a way that is not free immediately before and after the stop.
   */
  stops(axis: AxisId, dir: 1 | -1, limit = 16): HexStop[] {
    const check = this.checkTurn(axis);
    if (!check.ok) return [];

    const info = AXES[axis];
    const a = info.normal;
    const moving = check.moving;
    const movingSet = new Set(moving);
    const ownPair = new Set<HalfId>([info.pairHalfA, info.pairHalfB]);

    // 1. Collect all distinct world-space cut normals carried by the moving pieces.
    const worldNormals = new Map<string, Vec3>();
    for (const id of moving) {
      const m = this.orientation(id);
      for (const cn of this.pieces[id].cutNormals) {
        const wn = rotateVec3(m, cn);
        const k = `${Math.round(wn[0] * 1e5)},${Math.round(wn[1] * 1e5)},${Math.round(wn[2] * 1e5)}`;
        if (!worldNormals.has(k)) worldNormals.set(k, wn);
      }
    }

    // 2. Find exact candidate CW angles where any moving cut plane lands on any other B plane.
    const cands = new Map<number, number>();
    for (const wn of worldNormals.values()) {
      const wa = dot(wn, a);
      if (Math.abs(Math.abs(wa) - 1) < 1e-6) continue;
      for (const target of HALF_ORDER) {
        if (ownPair.has(target)) continue;
        const tn = AXES[target].normal;
        if (Math.abs(dot(tn, a) - wa) > 1e-5) continue;
        const t = aligningTurn(a, wn, tn);
        if (!t) continue;
        // aligningTurn returns right-handed angle `rh`; CW angle seen from outside is `-rh`.
        let cw = -t.angle;
        if (dir > 0) cw = cw > 1e-6 ? cw : cw + TWO_PI;
        else cw = cw < -1e-6 ? cw : cw - TWO_PI;
        if (Math.abs(cw) >= TWO_PI - 1e-6) continue;
        const bucket = Math.round(cw * 1e4);
        if (!cands.has(bucket)) cands.set(bucket, cw);
      }
    }

    // 3. Cache which other B axes have no stationary straddlers.
    const stillCache = new Map<HalfId, boolean>();
    const stillClear = (target: HalfId): boolean => {
      let ok = stillCache.get(target);
      if (ok === undefined) {
        ok = true;
        for (let i = 0; i < this.pieces.length; i++) {
          if (!movingSet.has(i) && this.halfSide(i, target) === STRADDLES) {
            ok = false;
            break;
          }
        }
        stillCache.set(target, ok);
      }
      return ok;
    };

    const movingClear = (rot: Mat3, target: HalfId): boolean => {
      const tn = AXES[target].normal;
      for (const id of moving) {
        if (classify(this.pieces[id], mat3Mul(rot, this.orientation(id)), tn, CUT_B) === STRADDLES) return false;
      }
      return true;
    };

    // 4. Verify each candidate angle, nearest first.
    const sorted = [...cands.values()].sort((x, y) => Math.abs(x) - Math.abs(y));
    const out: HexStop[] = [];
    for (const cw of sorted) {
      // Collapse any remaining near-duplicates across bucket boundaries.
      if (out.length > 0 && Math.abs(cw - out[out.length - 1].angleRad) < 5e-4) continue;
      const rot = axisAngleMat3(a, -cw);
      const before = axisAngleMat3(a, -(cw - dir * PROBE_RAD));
      const after = axisAngleMat3(a, -(cw + dir * PROBE_RAD));

      const unlocks: HalfId[] = [];
      let freeHalves = 0;
      for (const target of HALF_ORDER) {
        if (ownPair.has(target)) {
          // Own pair's halves stay clear when turning `axis` (either B_k/B_opp stays fixed, or M_k rotates in place).
          if (this.canTurn(target)) freeHalves++;
          continue;
        }
        if (!stillClear(target) || !movingClear(rot, target)) continue;
        freeHalves++;
        if (!(movingClear(before, target) && movingClear(after, target))) {
          unlocks.push(target);
        }
      }
      if (unlocks.length === 0) continue;
      out.push({ axis, angleRad: cw, unlocks, freeHalves });
      if (out.length >= limit) break;
    }
    return out;
  }

  /** Nearest valid stop for `axis` in direction `dir`, or null if blocked / no stop exists. */
  nextStop(axis: AxisId, dir: 1 | -1): HexStop | null {
    return this.stops(axis, dir, 1)[0] ?? null;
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

  unlockedHalves(): HalfId[] {
    return HALF_ORDER.filter((a) => this.canTurn(a));
  }

  unlockedSlices(): SliceId[] {
    return SLICE_ORDER.filter((a) => this.canTurn(a));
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

  /**
   * How far the pieces have left their solved places: how many moved to a different face region
   * (centroid dot with original centroid < 0.7) and how many have moved more than 0.4 in space.
   */
  mixing(): { readonly displaced: number; readonly farDisplaced: number } {
    let displaced = 0;
    let farDisplaced = 0;
    for (const p of this.pieces) {
      const c = rotateVec3(this.orientation(p.id), p.centroid);
      const dist = Math.hypot(c[0] - p.centroid[0], c[1] - p.centroid[1], c[2] - p.centroid[2]);
      if (dist > 0.25) displaced++;
      if (dist > 0.5) farDisplaced++;
    }
    return { displaced, farDisplaced };
  }

  /** Pieces not in their solved orientation. */
  movedCount(): number {
    let n = 0;
    for (let i = 0; i < this.orients.length; i++) if (this.orients[i] !== 0) n++;
    return n;
  }
}

export { FACE_COLORS };
