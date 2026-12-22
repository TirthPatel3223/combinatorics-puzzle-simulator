import { IDENTITY3, type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXIS_ORDER, type AxisFaceId, OVERLAP_TOL, STRADDLE_TOL, SWEEP_STEP_DEG } from './config';
import { AXIS_NORMALS, CUT_DISTANCE, EXACT_CHAIN_DELTAS_RAD, SOLVED_STOP_RADIANS } from './geometry';
import { INSANITY_PIECES } from './pieces';
import { OrientationTable, rotation } from './orient';

export interface InsanityTurn {
  readonly axis: AxisFaceId;
  /** Signed right-handed rotation angle about outward `AXIS_NORMALS[axis]`, in (-2pi, 2pi). */
  readonly angle: number;
}

export interface AxisStop {
  readonly axis: AxisFaceId;
  /** +1 = clockwise looking from outside (negative angle), -1 = anticlockwise (positive angle). */
  readonly dir: 1 | -1;
  /** Signed right-handed rotation angle in (-2pi, 2pi). */
  readonly angle: number;
  /** Positive sweep angle in degrees (in `(0, 360)`). */
  readonly absDeg: number;
  /** 1-based ordinal in direction `dir` (1 = nearest stop). */
  readonly index: number;
  /** Intersecting/neighboring axes whose alignment window opens at this stop. */
  readonly unlocks: readonly AxisFaceId[];
  /** True when every piece in the turning cap lands within the unit cube `[-1, 1]^3`. */
  readonly capCubic: boolean;
  /** True when the entire puzzle is in cubic shape after this turn. */
  readonly allCubic: boolean;
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
}

export interface Partition {
  readonly moving: readonly number[];
  readonly stationary: readonly number[];
  /** Indices of stationary pieces that cross the cut beyond EXACT_TOL. */
  readonly straddlers: readonly number[];
}

/** Each piece's collision sample points, flattened once (x, y, z, x, y, z, ...). */
const SAMPLE_XYZ: readonly Float64Array[] = INSANITY_PIECES.map((p) => {
  const out = new Float64Array(p.samples.length * 3);
  p.samples.forEach((v, i) => out.set(v, 3 * i));
  return out;
});
/** Reused by every sweep (the engine is single threaded and a sweep never nests). */
let SCRATCH_SAMPLES = new Float64Array(3 * 256);

const TWO_PI = 2 * Math.PI;
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/** Minimum inward straddle depth of piece vertices across plane `n·x = d`. */
function pieceStraddleDepth(vertsWorld: readonly Vec3[], n: Vec3, d: number): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < vertsWorld.length; i++) {
    const v = vertsWorld[i];
    const sd = v[0] * n[0] + v[1] * n[1] + v[2] * n[2] - d;
    if (sd < lo) lo = sd;
    if (sd > hi) hi = sd;
  }
  if (lo >= 0 || hi <= 0) return 0;
  return Math.min(-lo, hi);
}

/** Max |x|, |y|, |z| across a list of world vertices. */
export function maxCubeExtent(vertsWorld: readonly Vec3[]): number {
  let mx = 0;
  for (let i = 0; i < vertsWorld.length; i++) {
    const v = vertsWorld[i];
    const ax = Math.abs(v[0]);
    const ay = Math.abs(v[1]);
    const az = Math.abs(v[2]);
    if (ax > mx) mx = ax;
    if (ay > mx) mx = ay;
    if (az > mx) mx = az;
  }
  return mx;
}

/**
 * State of David Pitcher's Insanity Cube.
 * Stores one interned SO(3) orientation ID per moving piece (17 pieces total).
 */
export class InsanityState {
  readonly orient: number[];
  private mats: (Mat3 | null)[];
  private worldVerts: (Vec3[] | null)[];
  /** Per piece: its samples in world space (flat xyz), for the collision sweep. */
  private worldSamples: (Float64Array | null)[];
  /** Per piece: its cut planes in world space (flat nx, ny, nz, d), for the collision sweep. */
  private worldPlanes: (Float64Array | null)[];
  /**
   * Stop tables are expensive (a fine angular sweep plus collision checks), and the same table is
   * asked for again and again by the panel, the scrambler and click handling, so each one is
   * computed once per state. `apply()` clears it; orientation ids are only meaningful within one
   * `OrientationTable`, so the cache is per instance and is not shared by `clone()`.
   */
  private stopsCache = new Map<string, readonly AxisStop[]>();

  private constructor(
    readonly table: OrientationTable,
    orient: number[],
  ) {
    this.orient = orient;
    this.mats = orient.map(() => null);
    this.worldVerts = orient.map(() => null);
    this.worldSamples = orient.map(() => null);
    this.worldPlanes = orient.map(() => null);
  }

  static solved(table = new OrientationTable()): InsanityState {
    return new InsanityState(
      table,
      INSANITY_PIECES.map(() => OrientationTable.IDENTITY),
    );
  }

  clone(): InsanityState {
    return new InsanityState(this.table, [...this.orient]);
  }

  matrix(pieceId: number): Mat3 {
    let m = this.mats[pieceId];
    if (!m) {
      m = this.table.get(this.orient[pieceId]);
      this.mats[pieceId] = m;
    }
    return m;
  }

  verts(pieceId: number): readonly Vec3[] {
    let vs = this.worldVerts[pieceId];
    if (!vs) {
      const m = this.matrix(pieceId);
      vs = INSANITY_PIECES[pieceId].poly.vertices.map((v) => mat3Vec(m, v));
      this.worldVerts[pieceId] = vs;
    }
    return vs;
  }

  centroid(pieceId: number): Vec3 {
    return mat3Vec(this.matrix(pieceId), INSANITY_PIECES[pieceId].poly.centroid);
  }

  private samplesWorld(pieceId: number): Float64Array {
    let ws = this.worldSamples[pieceId];
    if (!ws) {
      const m = this.matrix(pieceId);
      const local = SAMPLE_XYZ[pieceId];
      ws = new Float64Array(local.length);
      for (let i = 0; i < local.length; i += 3) {
        const x = local[i], y = local[i + 1], z = local[i + 2];
        ws[i] = m[0] * x + m[1] * y + m[2] * z;
        ws[i + 1] = m[3] * x + m[4] * y + m[5] * z;
        ws[i + 2] = m[6] * x + m[7] * y + m[8] * z;
      }
      this.worldSamples[pieceId] = ws;
    }
    return ws;
  }

  /** The piece's planes in world space: a rotation keeps `d` and turns the normal. */
  private planesWorld(pieceId: number): Float64Array {
    let wp = this.worldPlanes[pieceId];
    if (!wp) {
      const m = this.matrix(pieceId);
      const planes = INSANITY_PIECES[pieceId].poly.planes;
      wp = new Float64Array(planes.length * 4);
      for (let k = 0; k < planes.length; k++) {
        const n = planes[k].n;
        wp[4 * k] = m[0] * n[0] + m[1] * n[1] + m[2] * n[2];
        wp[4 * k + 1] = m[3] * n[0] + m[4] * n[1] + m[5] * n[2];
        wp[4 * k + 2] = m[6] * n[0] + m[7] * n[1] + m[8] * n[2];
        wp[4 * k + 3] = planes[k].d;
      }
      this.worldPlanes[pieceId] = wp;
    }
    return wp;
  }

  isSolved(strict = false): boolean {
    const first = this.orient[0];
    if (this.orient.every((o) => o === first)) return true;
    if (!strict) {
      // Check if all piece orientations agree up to global cube rotation (strict=false: solved in any orientation)
      for (const m0 of [this.matrix(0)]) {
        const inv0 = mat3Transpose(m0);
        // Quick exact identity check unless checking rotated solved
        let same = true;
        for (let i = 1; i < INSANITY_PIECES.length; i++) {
          const rel = mat3Mul(inv0, this.matrix(i));
          for (let j = 0; j < 9; j++) {
            if (Math.abs(rel[j] - IDENTITY3[j]) > 1e-4) {
              same = false;
              break;
            }
          }
          if (!same) break;
        }
        if (same) return true;
      }
    }
    return false;
  }

  isCubic(tol = STRADDLE_TOL): boolean {
    for (let i = 0; i < INSANITY_PIECES.length; i++) {
      if (maxCubeExtent(this.verts(i)) > 1 + tol) return false;
    }
    return true;
  }

  /** Pieces whose centroid lies on the cap side (`n·c > CUT_DISTANCE`) plus any straddlers. */
  partition(axis: AxisFaceId, tol = STRADDLE_TOL): Partition {
    const n = AXIS_NORMALS[axis];
    const moving: number[] = [];
    const stationary: number[] = [];
    const straddlers: number[] = [];
    for (let i = 0; i < INSANITY_PIECES.length; i++) {
      const sd = dot(this.centroid(i), n) - CUT_DISTANCE;
      if (sd > 0) moving.push(i);
      else stationary.push(i);
      if (pieceStraddleDepth(this.verts(i), n, CUT_DISTANCE) > tol) {
        straddlers.push(i);
      }
    }
    return { moving, stationary, straddlers };
  }

  movingPieces(axis: AxisFaceId): number[] {
    return [...this.partition(axis).moving];
  }

  /** Axes that currently have no piece straddling their cut plane beyond `tol`. */
  freeAxes(tol = STRADDLE_TOL): AxisFaceId[] {
    const out: AxisFaceId[] = [];
    for (const ax of AXIS_ORDER) {
      const n = AXIS_NORMALS[ax];
      let blocked = false;
      for (let i = 0; i < INSANITY_PIECES.length; i++) {
        if (pieceStraddleDepth(this.verts(i), n, CUT_DISTANCE) > tol) {
          blocked = true;
          break;
        }
      }
      if (!blocked) out.push(ax);
    }
    return out;
  }

  blockedAxes(tol = STRADDLE_TOL): AxisFaceId[] {
    const free = new Set(this.freeAxes(tol));
    return AXIS_ORDER.filter((ax) => !free.has(ax));
  }

  /** Number of pieces currently poking outside the [-1, 1]^3 cube box beyond `tol`. */
  protrudingCount(tol = STRADDLE_TOL): number {
    let count = 0;
    for (let i = 0; i < INSANITY_PIECES.length; i++) {
      if (maxCubeExtent(this.verts(i)) > 1 + tol) count++;
    }
    return count;
  }

  /** Test whether turning `axis` by `angle` is physically unobstructed. */
  turnCheck(axis: AxisFaceId, angle: number, tol = STRADDLE_TOL): TurnCheck {
    const part = this.partition(axis, tol);
    if (part.straddlers.length > 0) {
      return { ok: false, moving: part.moving, blockers: part.straddlers };
    }
    const blockers = this.sweepCollisions(axis, angle, part);
    return { ok: blockers.length === 0, moving: part.moving, blockers };
  }

  /**
   * Moving pieces that would cut into a stationary piece somewhere along the turn, sampled every
   * `SWEEP_STEP_DEG`. Done in world space with no allocations: a stationary piece's planes and a
   * moving piece's sample points are rotated into the world once per state, so each step only turns the
   * sample points about the axis and tests them against the planes of the neighbours that are close.
   * A moving piece is dropped from further testing as soon as it is known to collide.
   */
  private sweepCollisions(axis: AxisFaceId, angle: number, part: Partition): number[] {
    const a = AXIS_NORMALS[axis];
    const steps = Math.max(1, Math.ceil(Math.abs(angle) / (SWEEP_STEP_DEG * RAD)));
    const moving = part.moving;
    const stationary = part.stationary;
    const hits: number[] = [];
    if (moving.length === 0 || stationary.length === 0) return hits;

    const nStat = stationary.length;
    const sCentroids = new Float64Array(nStat * 3);
    const sRadii = new Float64Array(nStat);
    const sPlanes: Float64Array[] = [];
    for (let j = 0; j < nStat; j++) {
      const s = stationary[j];
      const c = this.centroid(s);
      sCentroids[3 * j] = c[0];
      sCentroids[3 * j + 1] = c[1];
      sCentroids[3 * j + 2] = c[2];
      sRadii[j] = INSANITY_PIECES[s].radius;
      sPlanes.push(this.planesWorld(s));
    }
    // Turning about `a` keeps every point's height along `a`, so a moving sample can only get strictly
    // inside a stationary piece (deeper than OVERLAP_TOL behind all of its planes) if it is lower along
    // `a` than that piece's highest vertex by at least OVERLAP_TOL. Pairs that fail this can never
    // collide at any angle and are dropped up front; for a legal turn that is nearly every pair.
    const sTop = new Float64Array(nStat);
    for (let j = 0; j < nStat; j++) {
      let top = -Infinity;
      for (const v of this.verts(stationary[j])) {
        const h = v[0] * a[0] + v[1] * a[1] + v[2] * a[2];
        if (h > top) top = h;
      }
      sTop[j] = top;
    }
    const mSamplesAll = moving.map((m) => this.samplesWorld(m));
    const candidates: number[][] = [];
    for (let mi = 0; mi < moving.length; mi++) {
      const smp = mSamplesAll[mi];
      let low = Infinity;
      for (let i = 0; i < smp.length; i += 3) {
        const h = smp[i] * a[0] + smp[i + 1] * a[1] + smp[i + 2] * a[2];
        if (h < low) low = h;
      }
      const near: number[] = [];
      for (let j = 0; j < nStat; j++) {
        if (low < sTop[j] - OVERLAP_TOL + 1e-9) near.push(j);
      }
      candidates.push(near);
    }
    const mCentroids = moving.map((m) => this.centroid(m));
    const mSamples = mSamplesAll;
    const hit = new Uint8Array(moving.length);
    let remaining = 0;
    for (let mi = 0; mi < moving.length; mi++) {
      if (candidates[mi].length === 0) hit[mi] = 2; // can never collide: skipped in every step
      else remaining++;
    }

    for (let k = 1; k <= steps && remaining > 0; k++) {
      const q = rotation(a, (angle * k) / steps);
      const q0 = q[0], q1 = q[1], q2 = q[2], q3 = q[3], q4 = q[4], q5 = q[5], q6 = q[6], q7 = q[7], q8 = q[8];
      for (let mi = 0; mi < moving.length; mi++) {
        if (hit[mi]) continue;
        const mc = mCentroids[mi];
        const mcx = q0 * mc[0] + q1 * mc[1] + q2 * mc[2];
        const mcy = q3 * mc[0] + q4 * mc[1] + q5 * mc[2];
        const mcz = q6 * mc[0] + q7 * mc[1] + q8 * mc[2];
        const mr = INSANITY_PIECES[moving[mi]].radius;
        const samples = mSamples[mi];
        const nSamples = samples.length / 3;
        // The moving piece's samples in the world at this step, rotated lazily (only when a
        // stationary piece is near enough to matter).
        let rotated = false;
        let wx: Float64Array | null = null;

        const near = candidates[mi];
        for (let ni = 0; ni < near.length; ni++) {
          const j = near[ni];
          const dx = mcx - sCentroids[3 * j];
          const dy = mcy - sCentroids[3 * j + 1];
          const dz = mcz - sCentroids[3 * j + 2];
          const reach = mr + sRadii[j];
          if (dx * dx + dy * dy + dz * dz > reach * reach) continue;

          if (!rotated) {
            wx = SCRATCH_SAMPLES.length >= samples.length ? SCRATCH_SAMPLES : (SCRATCH_SAMPLES = new Float64Array(samples.length));
            for (let i = 0; i < samples.length; i += 3) {
              const x = samples[i], y = samples[i + 1], z = samples[i + 2];
              wx[i] = q0 * x + q1 * y + q2 * z;
              wx[i + 1] = q3 * x + q4 * y + q5 * z;
              wx[i + 2] = q6 * x + q7 * y + q8 * z;
            }
            rotated = true;
          }

          const planes = sPlanes[j];
          const nPlanes = planes.length / 4;
          let inside = false;
          for (let si = 0; si < nSamples && !inside; si++) {
            const px = wx![3 * si], py = wx![3 * si + 1], pz = wx![3 * si + 2];
            // Inside the stationary piece when it lies behind every plane by more than OVERLAP_TOL;
            // one plane at or past -OVERLAP_TOL is enough to rule the sample out.
            let behindAll = true;
            for (let pi = 0; pi < nPlanes; pi++) {
              const o = 4 * pi;
              if (planes[o] * px + planes[o + 1] * py + planes[o + 2] * pz - planes[o + 3] >= -OVERLAP_TOL) {
                behindAll = false;
                break;
              }
            }
            if (behindAll) inside = true;
          }
          if (inside) {
            hit[mi] = 1;
            remaining--;
            hits.push(moving[mi]);
            break;
          }
        }
      }
    }
    return hits;
  }

  /**
   * Compute all physical stop angles along `axis` in direction `dir` (+1 CW / -angle, -1 CCW / +angle).
   *
   * A candidate angle counts as a genuine physical stop when either:
   *  - an intersecting axis j != axis passes through a clean alignment window (width <= 32°), OR
   *  - all cap pieces return into the [-1, 1]^3 cube bounding box (narrow cubic-alignment window <= 30°).
   */
  stops(axis: AxisFaceId, dir: 1 | -1, tol = STRADDLE_TOL): readonly AxisStop[] {
    const key = `${axis}${dir}${tol}`;
    let out = this.stopsCache.get(key);
    if (!out) {
      out = this.computeStops(axis, dir, tol);
      this.stopsCache.set(key, out);
    }
    return out;
  }

  private computeStops(axis: AxisFaceId, dir: 1 | -1, tol: number): AxisStop[] {
    const part = this.partition(axis, tol);
    if (part.straddlers.length > 0) return [];

    const a = AXIS_NORMALS[axis];
    const cap = part.moving;
    const stat = part.stationary;
    const otherAxes = AXIS_ORDER.filter((ax) => ax !== axis);

    // Filter out axes already straddled by stationary pieces.
    const statClearAxes: AxisFaceId[] = [];
    for (const ax2 of otherAxes) {
      const n2 = AXIS_NORMALS[ax2];
      let clear = true;
      for (const i of stat) {
        if (pieceStraddleDepth(this.verts(i), n2, CUT_DISTANCE) > tol) {
          clear = false;
          break;
        }
      }
      if (clear) statClearAxes.push(ax2);
    }

    const statMaxExtent = stat.reduce((mx, i) => Math.max(mx, maxCubeExtent(this.verts(i))), 0);
    const capVerts = cap.map((i) => this.verts(i));

    // Flatten cap vertices into a typed buffer once to avoid inner-loop heap allocations.
    let totalCapVerts = 0;
    for (let ci = 0; ci < capVerts.length; ci++) totalCapVerts += capVerts[ci].length;
    const capXYZ = new Float64Array(totalCapVerts * 3);
    const capSlices: Array<[number, number]> = [];
    let wPos = 0;
    for (let ci = 0; ci < capVerts.length; ci++) {
      const vs = capVerts[ci];
      const start = wPos;
      for (let vi = 0; vi < vs.length; vi++) {
        capXYZ[wPos * 3] = vs[vi][0];
        capXYZ[wPos * 3 + 1] = vs[vi][1];
        capXYZ[wPos * 3 + 2] = vs[vi][2];
        wPos++;
      }
      capSlices.push([start, wPos]);
    }
    const rotXYZ = new Float64Array(totalCapVerts * 3);

    // Scan absDeg in [6, 354] at 0.25° resolution so narrow alignment windows are never skipped.
    const stepDeg = 0.25;
    const nSteps = Math.round((354 - 6) / stepDeg) + 1;
    const degGrid = new Float64Array(nSteps);
    for (let k = 0; k < nSteps; k++) degGrid[k] = 6 + k * stepDeg;

    const axisWindows = new Map<AxisFaceId, Array<{ minDeg: number; loDeg: number; hiDeg: number }>>();
    for (const ax2 of statClearAxes) axisWindows.set(ax2, []);
    const cubicWindows: Array<{ minDeg: number; loDeg: number; hiDeg: number }> = [];

    const openAxis = new Map<AxisFaceId, { lo: number; bestD: number; bestErr: number }>();
    let openCubic: { lo: number; bestD: number; bestErr: number } | null = null;

    for (let k = 0; k < nSteps; k++) {
      const absDeg = degGrid[k];
      const q = rotation(a, -dir * absDeg * RAD);
      const q0 = q[0], q1 = q[1], q2 = q[2];
      const q3 = q[3], q4 = q[4], q5 = q[5];
      const q6 = q[6], q7 = q[7], q8 = q[8];

      let capExtent = 0;
      for (let vi = 0; vi < totalCapVerts; vi++) {
        const idx = vi * 3;
        const vx = capXYZ[idx], vy = capXYZ[idx + 1], vz = capXYZ[idx + 2];
        const rx = q0 * vx + q1 * vy + q2 * vz;
        const ry = q3 * vx + q4 * vy + q5 * vz;
        const rz = q6 * vx + q7 * vy + q8 * vz;
        rotXYZ[idx] = rx;
        rotXYZ[idx + 1] = ry;
        rotXYZ[idx + 2] = rz;
        const ax = rx < 0 ? -rx : rx;
        const ay = ry < 0 ? -ry : ry;
        const az = rz < 0 ? -rz : rz;
        if (ax > capExtent) capExtent = ax;
        if (ay > capExtent) capExtent = ay;
        if (az > capExtent) capExtent = az;
      }

      for (let ai = 0; ai < statClearAxes.length; ai++) {
        const ax2 = statClearAxes[ai];
        const n2 = AXIS_NORMALS[ax2];
        const nx = n2[0], ny = n2[1], nz = n2[2];
        let worst = 0;
        for (let ci = 0; ci < capSlices.length; ci++) {
          const [s0, s1] = capSlices[ci];
          let lo = Infinity;
          let hi = -Infinity;
          for (let vi = s0; vi < s1; vi++) {
            const idx = vi * 3;
            const sd = rotXYZ[idx] * nx + rotXYZ[idx + 1] * ny + rotXYZ[idx + 2] * nz - CUT_DISTANCE;
            if (sd < lo) lo = sd;
            if (sd > hi) hi = sd;
          }
          if (lo < 0 && hi > 0) {
            const depth = -lo < hi ? -lo : hi;
            if (depth > worst) worst = depth;
          }
        }
        const cur = openAxis.get(ax2);
        if (worst <= tol) {
          if (!cur) openAxis.set(ax2, { lo: absDeg, bestD: absDeg, bestErr: worst });
          else if (worst < cur.bestErr) {
            cur.bestErr = worst;
            cur.bestD = absDeg;
          }
        } else if (cur) {
          axisWindows.get(ax2)!.push({ minDeg: cur.bestD, loDeg: cur.lo, hiDeg: absDeg - stepDeg });
          openAxis.delete(ax2);
        }
      }

      if (capExtent <= 1 + tol) {
        if (!openCubic) openCubic = { lo: absDeg, bestD: absDeg, bestErr: capExtent };
        else if (capExtent < openCubic.bestErr) {
          openCubic.bestErr = capExtent;
          openCubic.bestD = absDeg;
        }
      } else if (openCubic) {
        cubicWindows.push({ minDeg: openCubic.bestD, loDeg: openCubic.lo, hiDeg: absDeg - stepDeg });
        openCubic = null;
      }
    }
    for (const [ax2, cur] of openAxis.entries()) {
      axisWindows.get(ax2)!.push({ minDeg: cur.bestD, loDeg: cur.lo, hiDeg: 354 });
    }
    if (openCubic) cubicWindows.push({ minDeg: openCubic.bestD, loDeg: openCubic.lo, hiDeg: 354 });

    type RawEvent = { absDeg: number; axis?: AxisFaceId; cubic?: boolean };
    const events: RawEvent[] = [];

    // Refine narrow windows down to < 1e-6° and snap to exact closed-form stops when optimal.
    const exactAnglesDeg = [
      ...SOLVED_STOP_RADIANS.map((r) => (dir > 0 ? (TWO_PI - r) * DEG : r * DEG)),
      ...EXACT_CHAIN_DELTAS_RAD.map((r) => r * DEG),
    ];
    const refine = (approxDeg: number, evalErr: (d: number) => number): { deg: number; err: number } => {
      let lo = approxDeg - 1.5;
      let hi = approxDeg + 1.5;
      let bestD = approxDeg;
      let bestE = evalErr(approxDeg);
      // Sub-grid coarse sweep then Brent/ternary zoom to 1e-6°
      for (let d = lo; d <= hi + 1e-9; d += 0.1) {
        const e = evalErr(d);
        if (e < bestE) {
          bestE = e;
          bestD = d;
        }
      }
      lo = bestD - 0.15;
      hi = bestD + 0.15;
      for (let it = 0; it < 28; it++) {
        const m1 = lo + (hi - lo) / 3;
        const m2 = hi - (hi - lo) / 3;
        if (evalErr(m1) <= evalErr(m2)) hi = m2;
        else lo = m1;
      }
      bestD = 0.5 * (lo + hi);
      bestE = evalErr(bestD);

      for (const exactDeg of exactAnglesDeg) {
        if (Math.abs(exactDeg - bestD) < 0.5 && evalErr(exactDeg) <= bestE + 1e-4) {
          bestD = exactDeg;
          bestE = evalErr(exactDeg);
          break;
        }
      }
      return { deg: bestD, err: bestE };
    };

    for (const [ax2, wins] of axisWindows.entries()) {
      const n2 = AXIS_NORMALS[ax2];
      for (const w of wins) {
        // Real cut-plane alignments form tight peaks (typically 1.5°–6° wide); reject broad non-intersecting arcs.
        if (w.loDeg <= 6.5 || w.hiDeg >= 353.5 || w.hiDeg - w.loDeg > 15) continue;
        const r = refine(w.minDeg, (d) => {
          const q = rotation(a, -dir * d * RAD);
          let worst = 0;
          for (const vs of capVerts) {
            const sd = pieceStraddleDepth(vs.map((v) => mat3Vec(q, v)), n2, CUT_DISTANCE);
            if (sd > worst) worst = sd;
          }
          return worst;
        });
        events.push({ absDeg: r.deg, axis: ax2 });
      }
    }

    for (const w of cubicWindows) {
      if (w.loDeg <= 6.5 || w.hiDeg >= 353.5 || w.hiDeg - w.loDeg > 15) continue;
      const r = refine(w.minDeg, (d) => {
        const q = rotation(a, -dir * d * RAD);
        let mx = 0;
        for (const vs of capVerts) {
          for (const v of vs) {
            const rv = mat3Vec(q, v);
            mx = Math.max(mx, Math.abs(rv[0]), Math.abs(rv[1]), Math.abs(rv[2]));
          }
        }
        return mx;
      });
      events.push({ absDeg: r.deg, cubic: true });
    }

    events.sort((p, q) => p.absDeg - q.absDeg);

    // Cluster nearby alignment events within 6° into single physical stops.
    const clusters: Array<{ degs: number[]; unlocks: Set<AxisFaceId>; capCubic: boolean }> = [];
    for (const ev of events) {
      const last = clusters[clusters.length - 1];
      if (last && Math.abs(ev.absDeg - last.degs[0]) < 6.0) {
        last.degs.push(ev.absDeg);
        if (ev.axis) last.unlocks.add(ev.axis);
        if (ev.cubic) last.capCubic = true;
      } else {
        const unlocks = new Set<AxisFaceId>();
        if (ev.axis) unlocks.add(ev.axis);
        clusters.push({ degs: [ev.absDeg], unlocks, capCubic: Boolean(ev.cubic) });
      }
    }

    const out: AxisStop[] = [];
    for (const cl of clusters) {
      // Snap cluster angle to exact solved stop if any solved stop lies within 1.5° and satisfies tol
      let absDeg = cl.degs.reduce((s, x) => s + x, 0) / cl.degs.length;
      for (const rRad of SOLVED_STOP_RADIANS) {
        const solvedDeg = dir > 0 ? (TWO_PI - rRad) * DEG : rRad * DEG;
        if (Math.abs(solvedDeg - absDeg) < 1.5) {
          const qTest = rotation(a, -dir * solvedDeg * RAD);
          const rotTest = capVerts.map((vs) => vs.map((v) => mat3Vec(qTest, v)));
          let okAll = true;
          for (const ax2 of cl.unlocks) {
            const n2 = AXIS_NORMALS[ax2];
            for (const rv of rotTest) {
              if (pieceStraddleDepth(rv, n2, CUT_DISTANCE) > tol) {
                okAll = false;
                break;
              }
            }
          }
          if (cl.capCubic) {
            for (const rv of rotTest) if (maxCubeExtent(rv) > 1 + tol) okAll = false;
          }
          if (okAll) {
            absDeg = solvedDeg;
            break;
          }
        }
      }

      const angle = -dir * absDeg * RAD;
      if (this.sweepCollisions(axis, angle, part).length > 0) continue;

      const q = rotation(a, angle);
      let capExtent = 0;
      for (const vs of capVerts) {
        for (const v of vs) {
          const rv = mat3Vec(q, v);
          capExtent = Math.max(capExtent, Math.abs(rv[0]), Math.abs(rv[1]), Math.abs(rv[2]));
        }
      }
      const capCubic = cl.capCubic || capExtent <= 1 + tol;
      const allCubic = capCubic && statMaxExtent <= 1 + tol;

      out.push({
        axis,
        dir,
        angle,
        absDeg,
        index: out.length + 1,
        unlocks: AXIS_ORDER.filter((ax2) => cl.unlocks.has(ax2)),
        capCubic,
        allCubic,
      });
    }
    return out;
  }

  apply(t: InsanityTurn, check = true): number[] {
    let moving: readonly number[];
    if (check) {
      const res = this.turnCheck(t.axis, t.angle);
      if (!res.ok) {
        throw new Error(`turn ${t.axis} by ${(t.angle * DEG).toFixed(2)}° is blocked`);
      }
      moving = res.moving;
    } else {
      moving = this.partition(t.axis).moving;
    }

    const q = this.table.intern(rotation(AXIS_NORMALS[t.axis], t.angle));
    for (const i of moving) {
      this.orient[i] = this.table.mul(q, this.orient[i]);
      this.mats[i] = null;
      this.worldVerts[i] = null;
      this.worldSamples[i] = null;
      this.worldPlanes[i] = null;
    }
    this.stopsCache.clear();
    return [...moving];
  }
}
