import { aligningTurn } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, scale } from '../puzzle/vec';
import { type OrientationTable, rotateVec3 } from '../quantum4/orient';
import { ACROSS, BEYOND, type Cut, type TetraModel, type Grip, type TetraPiece, sideOf } from './pieces';
import { nearestCorner } from './specs';

/** A turn as performed: `angle` is clockwise seen from outside the grip, `label` how it is written. */
export interface TetraTurn {
  readonly grip: number;
  readonly angle: number;
  readonly label: string;
}

export function invertTurn(t: TetraTurn): TetraTurn {
  return { ...t, angle: -t.angle };
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
}

export interface TetraStop {
  readonly turn: TetraTurn;
  /** Size of the turn, 0 to pi. */
  readonly angle: number;
}

/** Side of every plane per orientation and piece, remembered per puzzle. */
const SIDES = new WeakMap<OrientationTable, Uint8Array[]>();

export function turnMatrix(g: Grip, angle: number): Mat3 {
  return axisAngleMat3(g.normal, -angle);
}

/** How a piece moves when its layer turns: all pieces alike, but gears roll. `m` is its orientation before the turn. */
export function pieceMotion(piece: TetraPiece, m: Mat3, g: Grip, angle: number): Mat3 {
  const { gear } = piece;
  if (!gear) return turnMatrix(g, angle);
  const own = axisAngleMat3(rotateVec3(m, gear.axis), -angle * gear.spin);
  return mat3Mul(turnMatrix(g, angle * gear.along), own);
}

const beyond = (p: Cut, x: Vec3): boolean => (p.value ? p.value(x) > 0 : dot(p.n, x) > p.d);

/** Label of a plain turn of `steps` steps (positive = clockwise). */
export function stepLabel(g: Grip, steps: number): string {
  let k = ((steps % g.order) + g.order) % g.order;
  if (2 * k > g.order) k -= g.order;
  const n = Math.abs(k);
  return `${g.id}${n > 1 ? n : ''}${k < 0 ? "'" : ''}`;
}

export class TetraState {
  private constructor(
    readonly model: TetraModel,
    readonly orients: Int32Array,
  ) {}

  static solved(model: TetraModel): TetraState {
    return new TetraState(model, new Int32Array(model.pieces.length));
  }

  clone(): TetraState {
    return new TetraState(this.model, this.orients.slice());
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.orients[piece]);
  }

  private side(piece: number, plane: number, orient = this.orients[piece]): number {
    const { table, pieces, planes } = this.model;
    let memo = SIDES.get(table);
    if (!memo) SIDES.set(table, (memo = []));
    const row = (memo[orient] ??= new Uint8Array(pieces.length * planes.length));
    const key = piece * planes.length + plane;
    return (row[key] ||= sideOf(pieces[piece], table.get(orient), planes[plane]));
  }

  check(grip: number): TurnCheck {
    const { model } = this;
    const { bounds } = model.grips[grip];
    const moving: number[] = [];
    const blockers: number[] = [];
    for (let i = 0; i < model.pieces.length; i++) {
      let inside = true;
      let across = false;
      for (const b of bounds) {
        let s = this.side(i, b.plane);
        if (s === ACROSS) {
          if (i < model.surface) {
            across = true;
            continue;
          }
          // The hidden cells only fill the inside: they go with the side their centre is on.
          const p = model.planes[b.plane];
          s = beyond(p, rotateVec3(this.matrix(i), model.pieces[i].centroid)) ? BEYOND : 0;
        }
        if ((s === BEYOND) !== b.beyond) inside = false;
      }
      if (inside && across) blockers.push(i);
      else if (inside) moving.push(i);
    }
    return { ok: blockers.length === 0, moving, blockers };
  }

  canTurn(grip: number): boolean {
    return this.check(grip).ok;
  }

  freeGrips(): number[] {
    return this.model.grips.flatMap((g) => (this.canTurn(g.index) ? [g.index] : []));
  }

  /**
   * Where the grip can stop when turned clockwise (+1) or anticlockwise (-1), up to half a turn, nearest
   * first. A grip that jumbles stops wherever a cut carried by the turning pieces lands on the cut of
   * another grip and leaves that one free to turn; the others stop at their steps. The Lee Pyraminx II
   * also stops at the twist its two halves have when it is solved.
   */
  stops(grip: number, dir: 1 | -1): TetraStop[] {
    const { model } = this;
    const g = model.grips[grip];
    const check = this.check(grip);
    if (!check.ok) return [];
    if (!g.jumbles) {
      return Array.from({ length: Math.floor(g.order / 2) }, (_, i) => {
        const angle = (i + 1) * g.step;
        return { angle, turn: { grip, angle: dir * angle, label: stepLabel(g, dir * (i + 1)) } };
      });
    }

    const a = g.normal;
    const surface = check.moving.filter((i) => i < model.surface);
    const turning = new Set(check.moving);
    const own = new Set(g.bounds.map((b) => b.plane));
    // Other planes that nothing standing still lies across.
    const targets = model.planes.flatMap((p, i) => {
      if (own.has(i) || Math.abs(dot(p.n, a)) > 1 - 1e-9) return [];
      for (let j = 0; j < model.surface; j++) if (!turning.has(j) && this.side(j, i) === ACROSS) return [];
      return [i];
    });
    const carried = new Map<string, { n: Vec3; d: number }>();
    for (const i of surface) {
      const m = this.matrix(i);
      for (const c of model.pieces[i].cuts) {
        const n = rotateVec3(m, c.n);
        carried.set(n.map((x) => Math.round(x * 1e5)).join() + Math.round(c.d * 1e5), { n, d: c.d });
      }
    }
    const angles = new Map<number, { angle: number; planes: Set<number> }>();
    for (const c of carried.values()) {
      for (const t of targets) {
        const p = model.planes[t];
        if (Math.abs(p.d - c.d) > 1e-6 || Math.abs(dot(p.n, a) - dot(c.n, a)) > 1e-6) continue;
        const turn = aligningTurn(a, c.n, p.n);
        if (!turn) continue;
        let angle = -turn.angle * dir;
        if (angle < -1e-6) angle += 2 * Math.PI;
        if (angle < 1e-4 || angle > Math.PI + 1e-6) continue;
        const key = Math.round(angle * 1e4);
        const hit = angles.get(key) ?? angles.get(key - 1) ?? angles.get(key + 1);
        if (hit) hit.planes.add(t);
        else angles.set(key, { angle, planes: new Set([t]) });
      }
    }
    const found: number[] = [];
    for (const { angle, planes } of angles.values()) {
      const rot = model.table.intern(turnMatrix(g, dir * angle));
      const clear = (t: number) => surface.every((i) => this.side(i, t, model.table.compose(rot, this.orients[i])) !== ACROSS);
      if ([...planes].some(clear)) found.push(angle);
    }
    if (g.twist !== undefined && found.length) {
      // Lined-up stops lie one step apart, so the nearest one tells how the halves stand to each other now.
      const near = Math.min(...found);
      const twist = dir > 0 ? g.twist : g.step - g.twist;
      for (let i = -1; i < g.order; i++) found.push(near + twist + i * g.step);
    }
    const out: TetraStop[] = [];
    let part = 0;
    for (const angle of found.sort((x, y) => x - y)) {
      if (angle < 1e-4 || angle > Math.PI + 1e-6 || (out.length && angle - out[out.length - 1].angle < 1e-4)) continue;
      const steps = angle / g.step;
      const whole = Math.abs(steps - Math.round(steps)) < 1e-5;
      part++;
      const exact = whole ? Math.round(steps) * g.step : angle;
      const label = whole ? stepLabel(g, dir * Math.round(steps)) : `${g.id}${dir > 0 ? '+' : '-'}${part > 1 ? part : ''}`;
      out.push({ angle: exact, turn: { grip, angle: dir * exact, label } });
    }
    return out;
  }

  /** A turn by whole steps, whether or not something else lines up there. */
  stepTurn(grip: number, steps: number): TetraTurn {
    const g = this.model.grips[grip];
    let k = ((steps % g.order) + g.order) % g.order;
    if (2 * k > g.order || (2 * k === g.order && steps < 0)) k -= g.order;
    return { grip, angle: k * g.step, label: stepLabel(g, steps) };
  }

  /** Makes the turn, unless a piece blocks it. */
  apply(turn: TetraTurn): TurnCheck {
    const check = this.check(turn.grip);
    if (!check.ok) return check;
    const { table, grips, pieces } = this.model;
    const rot = table.intern(turnMatrix(grips[turn.grip], turn.angle));
    for (const i of check.moving) {
      const own = pieces[i].gear ? table.intern(pieceMotion(pieces[i], this.matrix(i), grips[turn.grip], turn.angle)) : rot;
      this.orients[i] = table.compose(own, this.orients[i]);
    }
    return check;
  }

  /** Whether a piece lies flush in the solved shape. */
  private flush(piece: number): boolean {
    const { faces, pieces, k, convex, shell } = this.model;
    // Every turn of the fused Pyraminxes keeps their shape.
    if (!convex || this.orients[piece] === 0) return true;
    const m = this.matrix(piece);
    if (shell) return pieces[piece].stickers.every((s) => s.verts.every((v) => Math.abs(shell(rotateVec3(m, v))) < 0.004 * k));
    return pieces[piece].stickers.every((s) => {
      const n = rotateVec3(m, s.normal);
      if (!faces.some((p) => dot(p.n, n) > 1 - 1e-6)) return false;
      return s.verts.every((v) => {
        const w = rotateVec3(m, v);
        return faces.every((p) => dot(p.n, w) <= p.d + 1e-4 * k);
      });
    });
  }

  /** Pieces that do not lie flush in the solved shape. */
  protruding(): number {
    let n = 0;
    for (let i = 0; i < this.model.surface; i++) if (!this.flush(i)) n++;
    return n;
  }

  isShape(): boolean {
    return this.protruding() === 0;
  }

  /** The shape and all colours are those of the solved puzzle. The whole puzzle may be turned over. */
  isSolved(): boolean {
    if (!this.isShape()) return false;
    const { pieces, surface, group, spec, k } = this.model;
    let left = group.slice();
    for (let i = 0; i < surface; i++) {
      const m = this.matrix(i);
      for (const s of pieces[i].stickers) {
        const n = rotateVec3(m, s.normal);
        for (const part of s.parts) {
          const at = rotateVec3(m, part.centre);
          left = left.filter((g) => (spec.round ? spec.round.colourAt(rotateVec3(g, scale(at, 1 / k))) : spec.colour(nearestCorner(rotateVec3(g, scale(n, -1))), nearestCorner(rotateVec3(g, at)))) === part.colour);
          const mark = spec.round?.markAt;
          if (mark) left = left.filter((g) => mark(rotateVec3(g, scale(at, 1 / k))) === mark(scale(part.centre, 1 / k)));
          if (!left.length) return false;
        }
      }
    }
    return true;
  }
}
