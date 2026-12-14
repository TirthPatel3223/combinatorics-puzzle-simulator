/**
 * A memoised resolver for the MF8 Skewby Copter Plus (src/skewbycopter), answering the engine's questions per
 * pose instead of per state, so that the facts of every pose can be exported (facts-skewby.gen.ts) and a batched
 * legality oracle written in torch (Cube_Solving_Pipeline, puzzles/skewby/oracle.py).
 *
 * Every question the engine asks to resolve a turn is about one piece's pose (a piece shape at an exact world
 * transform), because every cut passes through the centre and nothing sweeps through anything (state.ts):
 *   - side(pose, axis): turns with the axis's cut, stays, or straddles it (then the axis is blocked);
 *   - candidates(pose, axis): the turns that line one of the pose's cuts up with another axis's cut;
 *   - crossings(pose, turn, target): does the pose straddle the target's cut after the turn, just past it, just
 *     short of it (the unlock probes).
 * `stillClear(target)` of the engine is then a fact about the staying poses, and `movingClear` about the turning
 * ones. `resolve` composes them exactly as `SkewbyState.stops` and `resolveTurn` do; the exporter's differential
 * test checks it against the unmodified engine.
 *
 * Tokens (68): for every turn, the next stop clockwise and anticlockwise ('+', '-'), and the full turn (an edge's
 * half turn; a corner's third clockwise and anticlockwise).
 */
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../../../src/puzzle/vec';
import { aligningTurn, rotation } from '../../../src/curvy/orient';
import { AXIS, THRESHOLD, TURNS, type TurnName, isEdge, regionMax, regionMin } from '../../../src/skewbycopter/geometry';
import { buildModel, type SkewbyModel } from '../../../src/skewbycopter/pieces';

export const NAX = TURNS.length; // 20: 12 edges then 8 corners
export const AXIS_NAMES: readonly TurnName[] = TURNS;
export const TOL = 1e-7;
export const PROBE = 0.003;
export const TWO_PI = 2 * Math.PI;
export const MOVING = 1;
export const STRADDLE = 2;

/** A token: an axis and one of 'stop+' (0), 'stop-' (1), 'full+' (2), 'full-' (3, corners only). */
export interface Token {
  readonly axis: number;
  readonly kind: 0 | 1 | 2 | 3;
  readonly name: string;
}
export const TOKENS: readonly Token[] = AXIS_NAMES.flatMap((name, axis) => {
  const kinds: Array<0 | 1 | 2 | 3> = isEdge(name) ? [0, 1, 2] : [0, 1, 2, 3];
  const suffix = ['+', '-', isEdge(name) ? '' : '', isEdge(name) ? '' : "'"];
  return kinds.map((kind) => ({ axis, kind, name: `${name}${suffix[kind]}` }));
});

/** A turn: an axis and an exact rotation (cos, sin), the signed angle in (-pi, pi]. */
export interface TurnRec {
  readonly axis: number;
  readonly c: number;
  readonly s: number;
  readonly theta: number;
}

export interface Cand {
  /** index into `turns` */
  readonly turn: number;
  /** the targets this pose's cuts line up with at that turn */
  readonly targets: readonly number[];
}

const keyOfMat = (m: Mat3, kind: number): string => {
  let s = `${kind}:`;
  for (let j = 0; j < 9; j++) s += Math.round(m[j] * 1e5) + ',';
  return s;
};

export class SkewbyTables {
  readonly model: SkewbyModel = buildModel();
  readonly pieces = this.model.pieces.length;
  poseKind: number[] = [];
  poseW: Mat3[] = [];
  private poseKeys = new Map<string, number>();
  private poseByKind: number[][] = this.model.shapes.map(() => []);
  private sideMemo: Array<Int8Array | undefined> = [];
  private candMemo: Array<Array<Cand[] | undefined> | undefined> = [];
  /** crossing bits per (pose, turn): Int8Array(NAX): bit0 at the stop, bit1 just past, bit2 just short, per target */
  private crossMemo = new Map<string, Int8Array>();
  turns: TurnRec[] = [];
  private turnKeys = new Map<string, number>();
  private applyMemo = new Map<string, number>();
  /** turn id of each axis's full turns: [axis][0: clockwise, 1: anticlockwise] */
  fullTurn: number[][] = [];
  readonly homePose: number[] = [];

  constructor() {
    for (let i = 0; i < this.pieces; i++) {
      const p = this.model.pieces[i];
      this.homePose.push(this.poseId(p.shape, p.home));
    }
    for (let a = 0; a < NAX; a++) {
      const full = isEdge(AXIS_NAMES[a]) ? Math.PI : (2 * Math.PI) / 3;
      const cw = this.turnId(a, Math.cos(-full), Math.sin(-full));
      const ccw = this.turnId(a, Math.cos(full), Math.sin(full));
      this.fullTurn.push([cw, ccw]);
    }
  }

  get poseCount(): number {
    return this.poseKind.length;
  }

  poseId(kind: number, W: Mat3): number {
    const k = keyOfMat(W, kind);
    const hit = this.poseKeys.get(k);
    if (hit !== undefined) return hit;
    for (const id of this.poseByKind[kind]) {
      const e = this.poseW[id];
      let same = true;
      for (let j = 0; j < 9 && same; j++) if (Math.abs(e[j] - W[j]) > 1e-9) same = false;
      if (same) {
        this.poseKeys.set(k, id);
        return id;
      }
    }
    const id = this.poseKind.length;
    this.poseKind.push(kind);
    this.poseW.push(W);
    this.poseByKind[kind].push(id);
    this.poseKeys.set(k, id);
    return id;
  }

  /** The pose of a kind at world transform W if it is already known (never adds one), else -1. */
  findPose(kind: number, W: Mat3): number {
    const hit = this.poseKeys.get(keyOfMat(W, kind));
    if (hit !== undefined) return hit;
    for (const id of this.poseByKind[kind]) {
      const e = this.poseW[id];
      let same = true;
      for (let j = 0; j < 9 && same; j++) if (Math.abs(e[j] - W[j]) > 1e-9) same = false;
      if (same) return id;
    }
    return -1;
  }

  /** Like `applyPose` but never adds a pose: -1 when the result is not a known pose. */
  applyKnown(x: number, k: number): number {
    const t = this.turns[k];
    const R = rotation(AXIS[AXIS_NAMES[t.axis]], t.c, t.s);
    return this.findPose(this.poseKind[x], mat3Mul(R, this.poseW[x]));
  }

  turnId(axis: number, c: number, s: number): number {
    const key = `${axis}:${Math.round(c * 1e6)}:${Math.round(s * 1e6) + 0}`;
    const hit = this.turnKeys.get(key);
    if (hit !== undefined) return hit;
    const id = this.turns.length;
    this.turns.push({ axis, c, s, theta: Math.atan2(s, c) });
    this.turnKeys.set(key, id);
    return id;
  }

  /** Raw geometry: where a piece shape at world transform W is relative to a turn's cut. */
  private sideGeom(kind: number, W: Mat3, a: number): -1 | 0 | 1 {
    const turn = AXIS_NAMES[a];
    const d = mat3Vec(mat3Transpose(W), AXIS[turn]);
    const t = THRESHOLD(turn);
    const region = this.model.shapes[kind].region;
    if (regionMin(region, d) >= t - TOL) return 1;
    if (regionMax(region, d) <= t + TOL) return -1;
    return 0;
  }

  side(x: number, a: number): number {
    let m = this.sideMemo[x];
    if (!m) {
      m = new Int8Array(NAX).fill(-2);
      this.sideMemo[x] = m;
    }
    if (m[a] === -2) m[a] = this.sideGeom(this.poseKind[x], this.poseW[x], a);
    return m[a];
  }

  cat(x: number, a: number): number {
    const s = this.side(x, a);
    return s === 1 ? MOVING : s === 0 ? STRADDLE : 0;
  }

  /** The turns about axis a that line a cut of pose x up with another axis's cut (the engine's `stops` candidates). */
  cands(x: number, a: number): Cand[] {
    let per = this.candMemo[x];
    if (!per) {
      per = new Array(NAX).fill(undefined);
      this.candMemo[x] = per;
    }
    const hit = per[a];
    if (hit) return hit;
    const out: Cand[] = [];
    if (this.side(x, a) === 1) {
      const axis = AXIS[AXIS_NAMES[a]];
      const W = this.poseW[x];
      const region = this.model.shapes[this.poseKind[x]].region;
      const found = new Map<number, { turn: number; targets: Set<number> }>();
      const seenN = new Set<string>();
      for (const arc of region.arcs) {
        const b = region.bounds[arc.bound];
        const n = mat3Vec(W, b.n);
        const key = `${Math.round(n[0] * 1e6)},${Math.round(n[1] * 1e6)},${Math.round(n[2] * 1e6)},${b.c > 0}`;
        if (seenN.has(key)) continue;
        seenN.add(key);
        const na = dot(n, axis);
        if (Math.abs(Math.abs(na) - 1) < 1e-9) continue;
        for (let ti = 0; ti < NAX; ti++) {
          if (ti === a || Math.abs(THRESHOLD(AXIS_NAMES[ti]) - b.c) > 1e-9) continue;
          const tb = AXIS[AXIS_NAMES[ti]];
          for (const sign of b.c > 0 ? [1] : [1, -1]) {
            const goal: Vec3 = [tb[0] * sign, tb[1] * sign, tb[2] * sign];
            if (Math.abs(dot(goal, axis) - na) > 1e-9) continue;
            const t = aligningTurn(axis, n, goal);
            if (!t) continue;
            let theta = t.angle;
            if (theta <= -Math.PI + 1e-9) theta = Math.PI;
            // a whole revolution is no turn
            if (Math.abs(theta) < 1e-7) continue;
            const k = Math.round(theta * 1e6);
            const f = found.get(k);
            if (f) f.targets.add(ti);
            else found.set(k, { turn: this.turnId(a, t.c, t.s), targets: new Set([ti]) });
          }
        }
      }
      for (const f of found.values()) out.push({ turn: f.turn, targets: [...f.targets].sort((p, q) => p - q) });
    }
    per[a] = out;
    return out;
  }

  /** Bits per target (index NAX*...): for pose x turned by turn k then probed: bit0 straddles target at the stop,
   * bit1 just past it (theta + PROBE), bit2 just short of it (theta - PROBE). One Int8 per target. */
  crossings(x: number, k: number): Int8Array {
    const key = `${x}:${k}`;
    const hit = this.crossMemo.get(key);
    if (hit) return hit;
    const t = this.turns[k];
    const axis = AXIS[AXIS_NAMES[t.axis]];
    const out = new Int8Array(NAX);
    const kind = this.poseKind[x];
    const W = this.poseW[x];
    const mats = [
      rotation(axis, t.c, t.s),
      rotation(axis, Math.cos(t.theta + PROBE), Math.sin(t.theta + PROBE)),
      rotation(axis, Math.cos(t.theta - PROBE), Math.sin(t.theta - PROBE)),
    ];
    for (let b = 0; b < 3; b++) {
      const R = mat3Mul(mats[b], W);
      for (let ti = 0; ti < NAX; ti++) if (ti !== t.axis && this.sideGeom(kind, R, ti) === 0) out[ti] |= 1 << b;
    }
    this.crossMemo.set(key, out);
    return out;
  }

  /** The pose x goes to when the turn k is applied (x must turn with k's axis). */
  applyPose(x: number, k: number): number {
    const key = `${x}:${k}`;
    const hit = this.applyMemo.get(key);
    if (hit !== undefined) return hit;
    const t = this.turns[k];
    const R = rotation(AXIS[AXIS_NAMES[t.axis]], t.c, t.s);
    const id = this.poseId(this.poseKind[x], mat3Mul(R, this.poseW[x]));
    this.applyMemo.set(key, id);
    return id;
  }

  inverseTurn(k: number): number {
    const t = this.turns[k];
    return this.turnId(t.axis, t.c, -t.s);
  }

  /** The shape of a state: the occupied placements, orientation ignored (placement keys per pose). */
  placementKey(x: number): string {
    const W = this.poseW[x];
    const region = this.model.shapes[this.poseKind[x]].region;
    return `${this.poseKind[x]}|` + region.bounds
      .map((b) => {
        const n = mat3Vec(W, b.n);
        return `${n.map((v) => Math.round(v * 1e4) + 0).join(',')},${Math.round(b.c * 100)},${b.side}`;
      })
      .sort()
      .join(';');
  }

  home(): Int32Array {
    return Int32Array.from(this.homePose);
  }

  /** Resolve one token in a state (a pose per piece). Returns the turn id, or -1 when blocked. */
  resolve(s: Int32Array, token: number): number {
    const tok = TOKENS[token];
    const a = tok.axis;
    const moving: number[] = [];
    const staying: number[] = [];
    for (let i = 0; i < this.pieces; i++) {
      const sd = this.side(s[i], a);
      if (sd === 0) return -1;
      if (sd === 1) moving.push(i);
      else staying.push(i);
    }
    if (tok.kind >= 2) return this.fullTurn[a][tok.kind === 2 ? 0 : 1];
    const dir = tok.kind === 0 ? 1 : -1;
    // candidates of every moving piece, with their targets
    const byTurn = new Map<number, Set<number>>();
    for (const i of moving) {
      for (const c of this.cands(s[i], a)) {
        let set = byTurn.get(c.turn);
        if (!set) byTurn.set(c.turn, (set = new Set()));
        for (const t of c.targets) set.add(t);
      }
    }
    const stillClearMemo = new Map<number, boolean>();
    const stillClear = (target: number): boolean => {
      let ok = stillClearMemo.get(target);
      if (ok === undefined) {
        ok = true;
        for (const i of staying) if (this.side(s[i], target) === 0) { ok = false; break; }
        stillClearMemo.set(target, ok);
      }
      return ok;
    };
    let best = -1;
    let bestAngle = Infinity;
    for (const [k, targets] of byTurn) {
      const th = this.turns[k].theta;
      const angle = dir > 0 ? (th < -1e-7 ? th : th - TWO_PI) : th > 1e-7 ? th : th + TWO_PI;
      if (Math.abs(angle) >= TWO_PI - 1e-7) continue;
      const mag = Math.abs(angle);
      if (mag >= bestAngle - 1e-12) continue;
      let unlocks = false;
      for (const t of targets) {
        if (!stillClear(t)) continue;
        let bits = 0;
        for (const i of moving) {
          bits |= this.crossings(s[i], k)[t];
          if (bits & 1) break;
        }
        // clear at the stop, but not clear both just before and just after it
        if (!(bits & 1) && bits & 6) { unlocks = true; break; }
      }
      if (unlocks) { best = k; bestAngle = mag; }
    }
    return best;
  }

  /** Apply turn k to a state: the pieces that turn with its axis change pose. */
  apply(s: Int32Array, k: number): Int32Array {
    const a = this.turns[k].axis;
    const out = s.slice();
    for (let i = 0; i < this.pieces; i++) if (this.side(s[i], a) === 1) out[i] = this.applyPose(s[i], k);
    return out;
  }

  /** The shape key of a state: sorted placement keys. */
  shapeKey(s: Int32Array): string {
    return Array.from(s, (x) => this.placementKey(x)).sort().join('#');
  }
}
