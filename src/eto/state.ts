import { aligningTurn, rotationByAngle } from '../curvy/orient';
import { type Mat3, type Vec3, dot } from '../puzzle/vec';
import { type Apart, type Band, type Placed, bandOf, movePlaced, place, separated } from './collide';
import { OVERLAP_MM, SWEEP_STEP_DEG } from './config';
import { ABOVE, ACROSS, type EtoModel, type Grip, sideOf } from './pieces';

/** A turn as performed: `angle` is clockwise seen from outside the grip, `label` how it is written. */
export interface EtoTurn {
  readonly grip: number;
  readonly angle: number;
  readonly label: string;
}

export function invertTurn(t: EtoTurn): EtoTurn {
  return { ...t, angle: -t.angle };
}

export interface TurnCheck {
  /** It can go somewhere: over, or to a stop on the way. */
  readonly ok: boolean;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
}

export interface EtoStop {
  readonly turn: EtoTurn;
  /** Size of the turn, 0 to pi. */
  readonly angle: number;
}

interface Parts {
  readonly moving: readonly number[];
  readonly standing: readonly number[];
  /** Pieces that lie across the cut, with those that go with it first. */
  readonly acrossMoving: readonly number[];
  readonly acrossStanding: readonly number[];
}
/** How far the edge can go before pieces run into each other (Infinity: all the way), and which do. */
interface Reach {
  readonly hit: number;
  readonly blockers: readonly number[];
}

interface Pair {
  readonly piece: number;
  readonly goes: boolean;
  readonly others: readonly Placed[];
  /** Its largest distance from the axis. */
  readonly far: number;
}

const HALF = Math.PI;
const PLACED = new WeakMap<EtoModel, Placed[][]>();
/** Side of every cut per orientation and piece, remembered per puzzle. */
const SIDES = new WeakMap<EtoModel, Uint8Array[]>();
const deg = (a: number) => (a * Math.PI) / 180;

export function turnMatrix(g: Grip, angle: number): Mat3 {
  return rotationByAngle(g.normal, -angle);
}

export class EtoState {
  private parted: (Parts | undefined)[] = [];
  private reached: (Reach | undefined)[] = [];
  private paired: (Pair[] | undefined)[] = [];
  private stopped: (EtoStop[] | undefined)[] = [];

  private constructor(
    readonly model: EtoModel,
    readonly orients: Int32Array,
  ) {}

  static solved(model: EtoModel): EtoState {
    return new EtoState(model, new Int32Array(model.pieces.length));
  }

  clone(): EtoState {
    const s = new EtoState(this.model, this.orients.slice());
    s.parted = this.parted.slice();
    s.reached = this.reached.slice();
    s.paired = this.paired.slice();
    s.stopped = this.stopped.slice();
    return s;
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.orients[piece]);
  }

  private side(piece: number, grip: number, orient = this.orients[piece]): number {
    const { model } = this;
    let memo = SIDES.get(model);
    if (!memo) SIDES.set(model, (memo = []));
    const row = (memo[orient] ??= new Uint8Array(model.pieces.length * model.grips.length));
    const key = piece * model.grips.length + grip;
    return (row[key] ||= sideOf(model.pieces[piece], model.table.get(orient), model.grips[grip].normal, model.cut));
  }

  /**
   * What goes with an edge when it turns. A piece across the cut goes with the side that holds its
   * middle; edge pieces are screwed to the core and only ever turn on their own axis.
   */
  parts(grip: number): Parts {
    const hit = this.parted[grip];
    if (hit) return hit;
    const { model } = this;
    const n = model.grips[grip].normal;
    const moving: number[] = [];
    const standing: number[] = [];
    const acrossMoving: number[] = [];
    const acrossStanding: number[] = [];
    for (const p of model.pieces) {
      const s = p.kind === 'core' ? 0 : this.side(p.id, grip);
      const across = s === ACROSS;
      const goes = p.anchor >= 0 ? p.anchor === grip : across ? dot(n, turned(this.matrix(p.id), p.centroid)) > model.cut : s === ABOVE;
      (goes ? moving : standing).push(p.id);
      if (across) (goes ? acrossMoving : acrossStanding).push(p.id);
    }
    return (this.parted[grip] = { moving, standing, acrossMoving, acrossStanding });
  }

  /** No piece at all lies across the edge's cut. */
  isClear(grip: number): boolean {
    const p = this.parts(grip);
    return !p.acrossMoving.length && !p.acrossStanding.length;
  }

  /**
   * Pairs of pieces that may meet while the edge turns: one lies across the cut, the other is on the other
   * side of the turn, and both reach the same heights and distances from the axis.
   */
  private pairs(grip: number): Pair[] {
    const known = this.paired[grip];
    if (known) return known;
    const { model } = this;
    const { moving, standing, acrossMoving, acrossStanding } = this.parts(grip);
    const n = model.grips[grip].normal;
    const tol = OVERLAP_MM * model.mm;
    const bands = new Map<number, Band>();
    const band = (i: number): Band => {
      let b = bands.get(i);
      if (!b) bands.set(i, (b = bandOf(this.still(i), n)));
      return b;
    };
    const out: Pair[] = [];
    const add = (i: number, others: readonly number[], goes: boolean) => {
      const a = band(i);
      const with_ = others.filter((j) => {
        const b = band(j);
        return Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom) > tol && Math.min(a.far, b.far) - Math.max(a.near, b.near) > tol;
      });
      if (with_.length) out.push({ piece: i, goes, others: with_.map((j) => this.still(j)), far: a.far });
    };
    for (const i of acrossStanding) add(i, moving, false);
    for (const i of acrossMoving) add(i, standing, true);
    return (this.paired[grip] = out);
  }

  /** The pieces that run into others with the edge turned by `angle`; every overhang into empty space passes. */
  private hitsAt(grip: number, angle: number): number[] {
    const { model } = this;
    const tol = OVERLAP_MM * model.mm;
    return this.pairs(grip).flatMap(({ piece, goes, others }) => {
      // Turning the one piece back is the same as turning all the others.
      const at = movePlaced(this.still(piece), turnMatrix(model.grips[grip], goes ? angle : -angle));
      return others.every((o) => separated(at, o, tol, { axis: 0, gap: 0 })) ? [] : [piece];
    });
  }

  /** Where a piece is now, remembered per puzzle, piece and orientation. */
  private still(piece: number): Placed {
    const { model } = this;
    let memo = PLACED.get(model);
    if (!memo) PLACED.set(model, (memo = []));
    const row = (memo[this.orients[piece]] ??= []);
    return (row[piece] ??= place(model.pieces[piece], this.matrix(piece)));
  }

  private reach(grip: number, dir: 1 | -1): Reach {
    const key = 2 * grip + (dir > 0 ? 1 : 0);
    const known = this.reached[key];
    if (known) return known;
    const { model } = this;
    const tol = OVERLAP_MM * model.mm;
    const step = deg(SWEEP_STEP_DEG);
    const steps = Math.round(HALF / step);
    const pairs = this.isClear(grip) ? [] : this.pairs(grip);
    const memos = pairs.map((p) => p.others.map((): Apart & { next: number } => ({ axis: 0, gap: 0, next: 1 })));
    let out: Reach = { hit: Infinity, blockers: [] };
    for (let k = 1; k <= steps && pairs.length; k++) {
      const blockers: number[] = [];
      pairs.forEach(({ piece, goes, others, far }, i) => {
        let at: Placed | null = null;
        for (let j = 0; j < others.length; j++) {
          const memo = memos[i][j];
          if (memo.next > k) continue;
          // Turning the one piece back is the same as turning all the others.
          at ??= movePlaced(this.still(piece), turnMatrix(model.grips[grip], (goes ? dir : -dir) * k * step));
          if (!separated(at, others[j], tol, memo)) {
            blockers.push(piece);
            return;
          }
          // No point of the piece moves faster than its farthest one, so a gap lets it skip ahead.
          memo.next = k + Math.max(1, Math.floor((memo.gap + tol) / far / step));
        }
      });
      if (blockers.length) {
        out = { hit: k * step, blockers };
        break;
      }
    }
    return (this.reached[key] = out);
  }

  check(grip: number): TurnCheck {
    const { moving } = this.parts(grip);
    if (this.canTurn(grip)) return { ok: true, moving, blockers: [] };
    return { ok: false, moving, blockers: [...new Set([...this.reach(grip, 1).blockers, ...this.reach(grip, -1).blockers])] };
  }

  canTurn(grip: number): boolean {
    return this.isClear(grip) || this.canFlip(grip) || this.stops(grip, 1).length > 0 || this.stops(grip, -1).length > 0;
  }
  /** Can the edge turn right over? */
  canFlip(grip: number): boolean {
    return this.isClear(grip) || this.reach(grip, 1).hit === Infinity || this.reach(grip, -1).hit === Infinity;
  }

  /** The grips that can turn. */
  freeGrips(): number[] {
    return this.model.grips.flatMap((g) => (this.canTurn(g.index) ? [g.index] : []));
  }
  /** The grips that can turn right over. */
  flippable(): number[] {
    return this.model.grips.flatMap((g) => (this.canFlip(g.index) ? [g.index] : []));
  }

  /**
   * Where the edge can stop when turned clockwise (+1) or anticlockwise (-1), up to half a turn, nearest
   * first: wherever a cut carried by the turning pieces lands on the cut of another edge and none of the
   * turning pieces lies across that one any more. Stops beyond a collision are left out.
   */
  stops(grip: number, dir: 1 | -1): readonly EtoStop[] {
    const key = 2 * grip + (dir > 0 ? 1 : 0);
    return (this.stopped[key] ??= this.findStops(grip, dir));
  }

  private findStops(grip: number, dir: 1 | -1): EtoStop[] {
    const { model } = this;
    const g = model.grips[grip];
    const a = g.normal;
    const { moving } = this.parts(grip);
    const { hit } = this.reach(grip, dir);
    const angles = new Map<number, { angle: number; grips: Set<number> }>();
    const seen = new Set<string>();
    for (const i of moving) {
      const p = model.pieces[i];
      const m = this.matrix(i);
      for (const c of p.cuts) {
        const n = turned(m, c);
        const key = n.map((x) => Math.round(x * 1e5)).join();
        if (seen.has(key)) continue;
        seen.add(key);
        for (const t of model.grips) {
          if (t.index === grip || Math.abs(dot(t.normal, a)) > 1 - 1e-9 || Math.abs(dot(t.normal, a) - dot(n, a)) > 1e-6) continue;
          const turn = aligningTurn(a, n, t.normal);
          if (!turn) continue;
          let angle = -turn.angle * dir;
          if (angle < -1e-6) angle += 2 * Math.PI;
          if (angle < 1e-4 || angle > HALF + 1e-6) continue;
          const k = Math.round(angle * 1e4);
          const old = angles.get(k) ?? angles.get(k - 1) ?? angles.get(k + 1);
          if (old) old.grips.add(t.index);
          else angles.set(k, { angle, grips: new Set([t.index]) });
        }
      }
    }
    if (![...angles.values()].some((x) => Math.abs(x.angle - HALF) < 1e-5)) angles.set(-1, { angle: HALF, grips: new Set() });
    const out: EtoStop[] = [];
    let part = 0;
    for (const { angle, grips } of [...angles.values()].sort((x, y) => x.angle - y.angle)) {
      if (angle > hit) break;
      const half = Math.abs(angle - HALF) < 1e-5;
      const exact = half ? HALF : angle;
      if (!half) {
        const rot = model.table.intern(turnMatrix(g, dir * exact));
        if (![...grips].some((t) => moving.every((i) => this.side(i, t, model.table.mul(rot, this.orients[i])) !== ACROSS))) continue;
        if (!this.isClear(grip) && this.hitsAt(grip, dir * exact).length) continue;
        part++;
      }
      const label = half ? g.id : `${g.id}${dir > 0 ? '+' : '-'}${part > 1 ? part : ''}`;
      out.push({ angle: exact, turn: { grip, angle: dir * exact, label } });
    }
    return out;
  }

  /** The half turn, in the direction asked for or, if something is in the way there, the other. */
  halfTurn(grip: number, dir: 1 | -1 = 1): EtoTurn | null {
    const way = this.isClear(grip) || this.reach(grip, dir).hit === Infinity ? dir : this.reach(grip, -dir as 1 | -1).hit === Infinity ? -dir : 0;
    return way ? { grip, angle: way * HALF, label: this.model.grips[grip].id } : null;
  }

  /** Makes the turn. The caller took it from `stops` or `halfTurn` of this state, or is undoing one. */
  apply(turn: EtoTurn): readonly number[] {
    const { moving } = this.parts(turn.grip);
    const { table, grips } = this.model;
    const rot = table.intern(turnMatrix(grips[turn.grip], turn.angle));
    for (const i of moving) this.orients[i] = table.mul(rot, this.orients[i]);
    this.parted = [];
    this.reached = [];
    this.paired = [];
    this.stopped = [];
    return moving;
  }

  /** Is the way free for this very turn? */
  allows(turn: EtoTurn): boolean {
    if (this.isClear(turn.grip)) return true;
    const size = Math.abs(turn.angle);
    return size <= this.reach(turn.grip, turn.angle > 0 ? 1 : -1).hit && !this.hitsAt(turn.grip, turn.angle).length;
  }

  /** Which face of the solved shape each sticker lies flush in, or -1; one entry per sticker. */
  private flush(piece: number): number[] {
    const { faces, pieces, k } = this.model;
    const m = this.matrix(piece);
    return pieces[piece].stickers.map((s) => {
      const n = turned(m, s.normal);
      const f = faces.findIndex((p) => dot(p.n, n) > 1 - 1e-6);
      if (f < 0) return -1;
      const inside = s.verts.every((v) => {
        const w = turned(m, v);
        return faces.every((p) => dot(p.n, w) <= p.d + 1e-4 * k);
      });
      return inside ? f : -1;
    });
  }

  /** Pieces that do not lie flush in the solved shape. */
  protruding(): number {
    let n = 0;
    for (let i = 0; i < this.model.surface; i++) if (this.orients[i] !== 0 && this.flush(i).includes(-1)) n++;
    return n;
  }

  isShape(): boolean {
    return this.protruding() === 0;
  }

  /** Every face shows one colour, and the shape is the solved one. The whole puzzle may be turned over. */
  isSolved(): boolean {
    const { pieces, surface, faces } = this.model;
    const seen = new Array<number>(faces.length).fill(-1);
    for (let i = 0; i < surface; i++) {
      const at = this.flush(i);
      for (let j = 0; j < at.length; j++) {
        const f = at[j];
        if (f < 0) return false;
        const colour = pieces[i].stickers[j].face;
        if (seen[f] === -1) seen[f] = colour;
        else if (seen[f] !== colour) return false;
      }
    }
    return true;
  }
}

function turned(m: Mat3, v: Vec3): Vec3 {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}
