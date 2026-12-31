import { aligningTurn } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Vec } from '../puzzle/vec';
import type { OrientationTable } from '../quantum4/orient';
import { faceDistance } from './cells';
import { distanceTo } from './region';
import { ACROSS, type DodecaModel, type Grip, INSIDE, OUTSIDE, type Part, sideOf, standsOut, zoneAt } from './model';

/** A turn as performed: `angle` is clockwise seen from outside, `label` how it is written. */
export interface Turn {
  readonly grip: number;
  readonly angle: number;
  readonly label: string;
}
export const invertTurn = (t: Turn): Turn => ({ ...t, angle: -t.angle });

export interface TurnCheck {
  readonly ok: boolean;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
}
export const turnMatrix = (g: Grip, angle: number): Mat3 => axisAngleMat3(g.n, -angle);

/** Label of a turn of `steps` steps (positive = clockwise). */
export function stepLabel(g: Grip, steps: number): string {
  const k = shortest(g, steps);
  const n = Math.abs(k);
  return `${g.id}${n > 1 ? n : ''}${k < 0 ? "'" : ''}`;
}
const shortest = (g: Grip, steps: number): number => {
  const k = ((steps % g.order) + g.order) % g.order;
  return 2 * k > g.order ? k - g.order : k;
};

/** Side of every axis per orientation and piece, remembered per puzzle. */
const SIDES = new WeakMap<OrientationTable, Uint8Array[]>();
const KNOWN = new WeakMap<DodecaModel, { readonly shape: readonly number[]; readonly sides: Map<number, Map<number, number>> }>();
const SPOTS = new WeakMap<DodecaModel, ReadonlyArray<ReadonlyArray<{ readonly at: Vec3; readonly zone: number }>>>();

/** A spot in every coloured area of every piece, with its colour zone. */
export function spotsOf(model: DodecaModel): ReadonlyArray<ReadonlyArray<{ readonly at: Vec3; readonly zone: number }>> {
  let all = SPOTS.get(model);
  if (all) return all;
  const { spec } = model;
  all = model.pieces.slice(0, model.surface).map((p) => {
    if (model.kinds[p.kind].pit) return [];
    const { ball } = p.solid;
    const zones = new Map<number, Vec3[]>();
    for (const q of p.points) {
      const zone = zoneAt(spec, q);
      const near = ball ? ball - Math.hypot(...q) : -faceDistance(spec.zones[zone], q);
      if (near < 0.05 && (ball || p.faces.includes(zone))) (zones.get(zone) ?? zones.set(zone, []).get(zone)!).push(q);
    }
    return [...zones].filter(([, q]) => q.length > 6).map(([zone, q]) => ({ zone, at: q.reduce((a, b) => [a[0] + b[0] / q.length, a[1] + b[1] / q.length, a[2] + b[2] / q.length] as Vec3, [0, 0, 0] as Vec3) }));
  });
  SPOTS.set(model, all);
  return all;
}

export class DodecaState {
  private constructor(readonly model: DodecaModel, readonly orients: Int32Array) {}
  static solved(model: DodecaModel): DodecaState {
    return new DodecaState(model, new Int32Array(model.pieces.length));
  }
  clone(): DodecaState {
    return new DodecaState(this.model, this.orients.slice());
  }
  matrix(piece: number): Mat3 {
    return this.model.table.get(this.orients[piece]);
  }
  /** Where a piece lies for a turn: taken along, left behind or in the way. */
  side(piece: number, grip: number, orient = this.orients[piece]): number {
    const part = this.part(piece, grip);
    if (!part) return OUTSIDE;
    let all = INSIDE;
    let across = false;
    for (const c of part.within) {
      const s = this.sideOfCap(piece, c, orient);
      if (s === ACROSS) across = true;
      else if (s === OUTSIDE) all = OUTSIDE;
    }
    for (const c of part.without) {
      const s = this.sideOfCap(piece, c, orient);
      if (s === ACROSS) across = true;
      else if (s === INSIDE) all = OUTSIDE;
    }
    return across ? ACROSS : all;
  }
  /** What a turn takes of the puzzle this piece belongs to. It is more while the turn holds the piece glued to the middle. */
  private part(piece: number, grip: number): Part | null {
    const { pieces, kinds, grips, glued } = this.model;
    const g = grips[grip];
    const { body } = kinds[pieces[piece].kind];
    return (body && g.held && this.side(glued, grip) === INSIDE ? g.held : g.parts)[body];
  }
  private sideOfCap(piece: number, cap: number, orient: number): number {
    const { table, pieces, caps } = this.model;
    let memo = SIDES.get(table);
    if (!memo) SIDES.set(table, (memo = []));
    const row = (memo[orient] ??= new Uint8Array(pieces.length * caps.length));
    const key = piece * caps.length + cap;
    return (row[key] ||= this.sideByKind(piece, cap, orient));
  }

  /** Pieces of a kind are copies: only the kind counts, and where the axis of the cut lies as seen from the piece. */
  private sideByKind(piece: number, cap: number, orient: number): number {
    const { table, pieces, caps } = this.model;
    let known = KNOWN.get(this.model);
    if (!known) {
      const shapes = caps.map((c) => JSON.stringify({ ...c.region, n: 0 }));
      KNOWN.set(this.model, (known = { shape: shapes.map((x) => shapes.indexOf(x)), sides: new Map() }));
    }
    const p = pieces[piece];
    const m = table.get(orient);
    const [x, y, z] = caps[cap].region.n;
    const a = m[0] * x + m[3] * y + m[6] * z;
    const b = m[1] * x + m[4] * y + m[7] * z;
    const c = m[2] * x + m[5] * y + m[8] * z;
    const h = p.home;
    const at = (i: number) => Math.round((h[i] * a + h[3 + i] * b + h[6 + i] * c) * 2e4) + 20001;
    const key = ((at(0) * 40003 + at(1)) * 40003 + at(2)) * 2;
    const own = p.kind * caps.length + known.shape[cap];
    let sides = known.sides.get(own);
    if (!sides) known.sides.set(own, (sides = new Map()));
    let side = sides.get(key);
    if (side === undefined) sides.set(key, (side = sideOf(p, m, caps[cap].region)));
    return side;
  }

  check(grip: number): TurnCheck {
    const { pieces, surface } = this.model;
    const moving: number[] = [];
    const blockers: number[] = [];
    for (let i = 0; i < pieces.length; i++) {
      const s = this.side(i, grip);
      if (s === INSIDE) moving.push(i);
      else if (s === ACROSS) {
        if (i < surface) blockers.push(i);
        // What only fills the inside goes with the side its middle is on.
        else if (this.middleInside(i, grip)) moving.push(i);
      }
    }
    return { ok: blockers.length === 0, moving, blockers };
  }
  /** Whether an orientation is one of the rotations of the solved shape. */
  private whole(orient: number): boolean {
    const m = this.model.table.get(orient);
    return orient === 0 || this.model.spec.group.some((g) => g.every((x, i) => Math.abs(x - m[i]) < 1e-5));
  }
  private middleInside(piece: number, grip: number): boolean {
    const at = mat3Vec(this.matrix(piece), this.model.pieces[piece].centre);
    const { caps } = this.model;
    const part = this.part(piece, grip);
    return !!part && part.within.every((c) => distanceTo(caps[c].region, at) < 0) && part.without.every((c) => distanceTo(caps[c].region, at) >= 0);
  }
  canTurn(grip: number): boolean {
    for (let i = 0; i < this.model.surface; i++) if (this.side(i, grip) === ACROSS) return false;
    return true;
  }
  freeGrips(): number[] {
    return this.model.grips.flatMap((g) => (this.canTurn(g.index) ? [g.index] : []));
  }

  /**
   * Where the axis can stop when turned clockwise (+1) or anticlockwise (-1), up to half a turn, nearest first. On a
   * jumbling puzzle that is wherever a cut carried by the turning pieces comes to lie on the cut of another axis
   * and leaves that one free to turn; on the others at every step.
   */
  stops(grip: number, dir: 1 | -1): Turn[] {
    const { model } = this;
    const g = model.grips[grip];
    const check = this.check(grip);
    if (!check.ok) return [];
    if (g.stops) {
      const per = g.stops / g.order;
      return Array.from({ length: Math.floor(g.stops / 2) }, (_, i) => {
        const k = i + 1;
        return { grip, angle: (dir * k * 2 * Math.PI) / g.stops!, label: k % per ? `${g.id}${dir > 0 ? '+' : '-'}${i ? k : ''}` : stepLabel(g, (dir * k) / per) };
      });
    }
    if (!model.spec.jumbles) return Array.from({ length: Math.floor(g.order / 2) }, (_, i) => ({ grip, angle: dir * (i + 1) * g.step, label: stepLabel(g, dir * (i + 1)) }));
    const surface = check.moving.filter((i) => i < model.surface);
    const turning = new Uint8Array(model.surface);
    for (const i of surface) turning[i] = 1;
    // Axes that nothing standing still lies across.
    const targets = model.grips.filter((t) => {
      if (Math.abs(dot(t.n, g.n)) > 1 - 1e-9) return false;
      for (let j = 0; j < model.surface; j++) if (!turning[j] && this.side(j, t.index) === ACROSS) return false;
      return true;
    });
    const carried = new Map<string, Vec3>();
    for (const i of surface) {
      const m = this.matrix(i);
      for (const c of model.pieces[i].cuts) {
        const n = mat3Vec(m, model.caps[c].n);
        carried.set(n.map((x) => Math.round(x * 1e5) + 0).join(), n);
      }
    }
    const angles = new Map<number, { angle: number; to: Set<number> }>();
    for (const n of carried.values()) for (const t of targets) {
      if (Math.abs(dot(t.n, g.n) - dot(n, g.n)) > 1e-6) continue;
      const turn = aligningTurn(g.n, n, t.n);
      if (!turn) continue;
      let angle = -turn.angle * dir;
      if (angle < -1e-6) angle += 2 * Math.PI;
      if (angle < 1e-4 || angle > Math.PI + 1e-6) continue;
      const key = Math.round(angle * 1e4);
      const hit = angles.get(key) ?? angles.get(key - 1) ?? angles.get(key + 1);
      if (hit) hit.to.add(t.index);
      else angles.set(key, { angle, to: new Set([t.index]) });
    }
    const out: Turn[] = [];
    let part = 0;
    for (const { angle, to } of [...angles.values()].sort((a, b) => a.angle - b.angle)) {
      const rot = model.table.intern(turnMatrix(g, dir * angle));
      const clear = (t: number) => surface.every((i) => this.side(i, t, model.table.compose(rot, this.orients[i])) !== ACROSS);
      if (![...to].some(clear)) continue;
      const steps = angle / g.step;
      const whole = g.order > 1 && Math.abs(steps - Math.round(steps)) < 1e-5;
      part++;
      const exact = whole ? Math.round(steps) * g.step : angle;
      out.push({ grip, angle: dir * exact, label: whole ? stepLabel(g, dir * Math.round(steps)) : `${g.id}${dir > 0 ? '+' : '-'}${part > 1 ? part : ''}` });
    }
    return out;
  }
  /** A turn by whole steps, whether or not something else lines up there. */
  stepTurn(grip: number, steps: number): Turn {
    const g = this.model.grips[grip];
    const k = shortest(g, steps);
    // Half a turn goes the way that was asked for.
    return { grip, angle: (2 * k === g.order && steps < 0 ? -k : k) * g.step, label: stepLabel(g, steps) };
  }
  /** How many steps a face stands from its solved place, -2 to 2, for puzzles whose faces turn only part of the way. */
  position(grip: number): number {
    const { grips, pieces, kinds, caps } = this.model;
    const g = grips[grip];
    const own = pieces.findIndex((p) => kinds[p.kind].inside.length === 1 && dot(mat3Vec(p.home, caps[kinds[p.kind].inside[0]].n), g.n) > 1 - 1e-7);
    const m = this.matrix(own);
    for (let k = 0; k < g.order; k++) if (turnMatrix(g, k * g.step).every((x, i) => Math.abs(x - m[i]) < 1e-4)) return shortest(g, k);
    throw new Error(`${g.id} stands between two steps`);
  }
  /** Whether a face may be turned that far: always, but for puzzles with a stop on every face. */
  within(turn: Turn): boolean {
    const { limit } = this.model.spec;
    if (!limit) return true;
    return Math.abs(this.position(turn.grip) + Math.round(turn.angle / this.model.grips[turn.grip].step)) <= limit;
  }
  /** Colour of the centre that now lies on each face, for puzzles whose centres travel. */
  faceColours(): number[] {
    const { model } = this;
    const { spec, pieces, kinds } = model;
    const centres = pieces.slice(0, model.surface).filter((p) => !kinds[p.kind].body && p.faces.length === 1);
    return spec.zones.map((z) => {
      const p = centres.find((c) => dot(mat3Vec(this.matrix(c.id), spec.zones[c.faces[0]].n), z.n) > 1 - 1e-6)!;
      return spec.colours[p.faces[0]];
    });
  }
  /** Makes the turn, unless a piece blocks it. */
  apply(turn: Turn): TurnCheck {
    let check = this.check(turn.grip);
    if (check.ok && !this.within(turn)) check = { ...check, ok: false };
    if (!check.ok) return check;
    const { table, grips } = this.model;
    const rot = table.intern(turnMatrix(grips[turn.grip], turn.angle));
    for (const i of check.moving) this.orients[i] = table.compose(rot, this.orients[i]);
    return check;
  }

  /** Pieces that do not lie flush in the solved shape. */
  protruding(): number {
    const { model } = this;
    if (!model.spec.jumbles || model.spec.solid.ball) return 0;
    let n = 0;
    for (let i = 0; i < model.surface; i++) if (this.orients[i] && standsOut(model, model.pieces[i], this.matrix(i)) > 0.01) n++;
    return n;
  }
  /** The shape and all colours are those of the solved puzzle, which may lie turned over as a whole. */
  isSolved(): boolean {
    const { model } = this;
    const { spec, table } = model;
    // On a jumbling puzzle every piece must also be home in one of the shape's own rotations.
    if (spec.jumbles) for (let i = 0; i < model.surface; i++) if (!this.whole(this.orients[i])) return false;
    let left = spec.group.slice();
    const spots = spotsOf(model);
    for (let i = 0; i < model.surface; i++) {
      const m = table.get(this.orients[i]);
      for (const s of spots[i]) {
        const at = mat3Vec(m, s.at);
        left = left.filter((g) => spec.colours[zoneAt(spec, mat3Vec(g, at))] === spec.colours[s.zone]);
        if (!left.length) return false;
      }
    }
    return true;
  }
}
