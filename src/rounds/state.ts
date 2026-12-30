/** Where every piece is: each has the id of a pose, a rotation with a shift. */
import { rotationByAngle } from '../curvy/orient';
import { type Mat3, type Vec3, IDENTITY3, add, dot, length, mat3Mul, mat3Vec, scale, sub } from '../puzzle/vec';
import type { Spec } from './spec';

export interface Pose {
  readonly m: Mat3;
  readonly t: Vec3;
}
export const place = ({ m, t }: Pose, p: Vec3): Vec3 => add(mat3Vec(m, p), t);

export interface Turn {
  readonly grip: number;
  /** Signed; positive is anticlockwise seen from the end of the axis. */
  readonly angle: number;
  /** How far the pieces move along the axis meanwhile. */
  readonly rise: number;
  readonly pose: number;
}

/** The poses met so far. A product is looked up among them, so that a piece that comes back is exactly where it was. */
class Poses {
  private readonly all: Pose[] = [];
  private readonly products = new Map<number, number>();
  /** Ids by roughly where a pose puts the origin and the first axis. */
  private readonly cells = new Map<string, number[]>();

  constructor() {
    this.intern({ m: IDENTITY3, t: [0, 0, 0] });
  }

  get(id: number): Pose {
    return this.all[id];
  }
  intern(pose: Pose): number {
    const at = [...pose.t, pose.m[0], pose.m[4], pose.m[8]];
    const key = (nudge: number) => at.map((x) => Math.round((x + nudge) * 64 + 0.317)).join();
    const same = (id: number) => {
      const q = this.all[id];
      return length(sub(q.t, pose.t)) < 1e-5 && q.m.every((x, i) => Math.abs(x - pose.m[i]) < 1e-5);
    };
    // Close to the border of a cell a pose is filed in both.
    const keys = [...new Set([key(-3e-5), key(3e-5)])];
    for (const k of keys) {
      const known = this.cells.get(k)?.find(same);
      if (known !== undefined) return known;
    }
    const id = this.all.push(pose) - 1;
    for (const k of keys) this.cells.set(k, [...(this.cells.get(k) ?? []), id]);
    return id;
  }
  /** Pose `b`, then `a`. */
  mul(a: number, b: number): number {
    const key = a * 0x100000 + b;
    let out = this.products.get(key);
    if (out === undefined) {
      const [p, q] = [this.all[a], this.all[b]];
      this.products.set(key, (out = this.intern({ m: mat3Mul(p.m, q.m), t: place(p, q.t) })));
    }
    return out;
  }
  get size(): number {
    return this.all.length;
  }
}

/** Pieces that reach across a rim by no more than this lie beside it. */
const TOUCH = 0.004;
/** How many plain turns of a grip lead back. */
export const cycleOf = (g: { readonly degrees: number }): number => Math.round(360 / g.degrees);

export class Model {
  readonly poses = new Poses();
  private readonly held = new Map<number, Int8Array>();

  constructor(readonly spec: Spec) {}

  /** Pieces a hand can move. */
  get count(): number {
    return this.spec.parts.filter((p) => !p.housing).length;
  }
  gripNamed(name: string): number {
    return this.spec.grips.findIndex((g) => g.name === name);
  }
  /** Per grip: 1 if the piece, in this pose, turns along; 2 if it lies across the rim. */
  heldAt(part: number, pose: number): Int8Array {
    const key = pose * this.spec.parts.length + part;
    let out = this.held.get(key);
    if (!out) {
      const p = place(this.poses.get(pose), this.spec.parts[part].center);
      const outline = this.spec.parts[part].outline?.map((q) => place(this.poses.get(pose), q));
      this.held.set(key, (out = Int8Array.from(this.spec.grips, (g) => {
        if (!g.rim || !outline) return g.holds(p) ? 1 : 0;
        const from = outline.map((q) => length(sub(q, g.at)) - g.rim!);
        if (from.every((d) => d < TOUCH)) return 1;
        return from.every((d) => d > -TOUCH) ? 0 : 2;
      })));
    }
    return out;
  }
}

export class State {
  private constructor(
    readonly model: Model,
    private readonly at: Int32Array,
  ) {}

  static solved(model: Model): State {
    return new State(model, new Int32Array(model.spec.parts.length));
  }
  clone(): State {
    return new State(this.model, this.at.slice());
  }
  poseId(part: number): number {
    return this.at[part];
  }
  pose(part: number): Pose {
    return this.model.poses.get(this.at[part]);
  }
  center(part: number): Vec3 {
    return place(this.pose(part), this.model.spec.parts[part].center);
  }
  members(grip: number): number[] {
    return [...this.at.keys()].filter((i) => this.model.heldAt(i, this.at[i])[grip] === 1);
  }
  /** Whether no piece lies across the rim. */
  canTurn(grip: number): boolean {
    return this.at.every((pose, i) => this.model.heldAt(i, pose)[grip] !== 2);
  }
  /** Whether so many plain turns, clockwise if positive, leave every piece on its thread. */
  inThread(grip: number, steps: number): boolean {
    const { grips, parts } = this.model.spec;
    const { axis, rise } = grips[grip];
    return !rise || this.members(grip).every((i) => {
      const { travel, center } = parts[i];
      const up = dot(axis, sub(this.center(i), center)) + steps * rise;
      return !travel || (up > travel[0] - 1e-6 && up < travel[1] + 1e-6);
    });
  }
  free(): Set<number> {
    return new Set([...this.model.spec.grips.keys()].filter((g) => this.canTurn(g) && (this.inThread(g, 1) || this.inThread(g, -1))));
  }
  /** After how many plain turns one way another circle can be turned that shares pieces with this one. */
  stops(grip: number, clockwise: boolean): number[] {
    const { grips, blocks } = this.model.spec;
    const own = grips[grip];
    const all = Array.from({ length: cycleOf(own) - 1 }, (_, k) => k + 1);
    if (!blocks) return all;
    const others = [...grips.keys()].filter((g) => g !== grip && length(sub(grips[g].at, own.at)) < own.rim! + grips[g].rim! - 0.05);
    const next = this.clone();
    const step = this.step(grip, clockwise ? 1 : -1);
    return all.filter(() => {
      next.apply(step);
      return others.some((g) => next.canTurn(g));
    });
  }
  /** Some plain turns, clockwise if positive. */
  step(grip: number, steps: number): Turn {
    const { axis, at, degrees, rise: each = 0 } = this.model.spec.grips[grip];
    const angle = (-steps * degrees * Math.PI) / 180;
    const rise = steps * each;
    const m = rotationByAngle(axis, angle);
    return { grip, angle, rise, pose: this.model.poses.intern({ m, t: add(sub(at, mat3Vec(m, at)), scale(axis, rise)) }) };
  }
  apply(t: Turn): void {
    for (const i of this.members(t.grip)) this.at[i] = this.model.poses.mul(t.pose, this.at[i]);
  }
  isSolved(): boolean {
    return this.model.spec.solved(this);
  }
}

export const invertTurn = (model: Model, t: Turn): Turn => State.solved(model).step(t.grip, Math.round((t.angle * 180) / Math.PI / model.spec.grips[t.grip].degrees));
