import { aligningTurn } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, dot } from '../puzzle/vec';
import { type OrientationTable, rotateVec3 } from '../quantum4/orient';
import { ACROSS, BEYOND, type OctaModel, type Grip, sideOf } from './pieces';

/** A turn as performed: `angle` is clockwise seen from outside the grip, `label` how it is written. */
export interface OctaTurn {
  readonly grip: number;
  readonly angle: number;
  readonly label: string;
}

export function invertTurn(t: OctaTurn): OctaTurn {
  return { ...t, angle: -t.angle };
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
}

export interface OctaStop {
  readonly turn: OctaTurn;
  /** Size of the turn, 0 to pi. */
  readonly angle: number;
}

/** Side of every plane per orientation and piece, remembered per puzzle. */
const SIDES = new WeakMap<OrientationTable, Uint8Array[]>();

export function turnMatrix(g: Grip, angle: number): Mat3 {
  return axisAngleMat3(g.normal, -angle);
}

/** Label of a plain turn of `steps` steps (positive = clockwise). */
export function stepLabel(g: Grip, steps: number): string {
  let k = ((steps % g.order) + g.order) % g.order;
  if (2 * k > g.order) k -= g.order;
  const n = Math.abs(k);
  return `${g.id}${n > 1 ? n : ''}${k < 0 ? "'" : ''}`;
}

export class OctaState {
  private constructor(
    readonly model: OctaModel,
    readonly orients: Int32Array,
  ) {}

  static solved(model: OctaModel): OctaState {
    return new OctaState(model, new Int32Array(model.pieces.length));
  }

  clone(): OctaState {
    return new OctaState(this.model, this.orients.slice());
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
          s = dot(p.n, rotateVec3(this.matrix(i), model.pieces[i].centroid)) > p.d ? BEYOND : 0;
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
   * another grip and leaves that one free to turn; the others stop at their steps.
   */
  stops(grip: number, dir: 1 | -1): OctaStop[] {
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
    const out: OctaStop[] = [];
    let part = 0;
    for (const { angle, planes } of [...angles.values()].sort((x, y) => x.angle - y.angle)) {
      const half = Math.abs(angle - Math.PI) < 1e-5;
      const rot = model.table.intern(turnMatrix(g, dir * (half ? Math.PI : angle)));
      const clear = (t: number) => surface.every((i) => this.side(i, t, model.table.compose(rot, this.orients[i])) !== ACROSS);
      if (!half && ![...planes].some(clear)) continue;
      if (!half) part++;
      const label = half ? g.id : `${g.id}${dir > 0 ? '+' : '-'}${part > 1 ? part : ''}`;
      out.push({ angle: half ? Math.PI : angle, turn: { grip, angle: dir * (half ? Math.PI : angle), label } });
    }
    return out;
  }

  /** A turn by whole steps, whether or not something else lines up there. */
  stepTurn(grip: number, steps: number): OctaTurn {
    const g = this.model.grips[grip];
    let k = ((steps % g.order) + g.order) % g.order;
    if (2 * k > g.order || (2 * k === g.order && steps < 0)) k -= g.order;
    return { grip, angle: k * g.step, label: stepLabel(g, steps) };
  }

  /** Makes the turn, unless a piece blocks it. */
  apply(turn: OctaTurn): TurnCheck {
    const check = this.check(turn.grip);
    if (!check.ok) return check;
    const { table, grips } = this.model;
    const rot = table.intern(turnMatrix(grips[turn.grip], turn.angle));
    for (const i of check.moving) this.orients[i] = table.compose(rot, this.orients[i]);
    return check;
  }

  /** Which face of the solved shape each sticker lies flush in, or -1; one entry per sticker. */
  private flush(piece: number): number[] {
    const { faces, pieces, k } = this.model;
    const m = this.matrix(piece);
    return pieces[piece].stickers.map((s) => {
      const n = rotateVec3(m, s.normal);
      const f = faces.findIndex((p) => dot(p.n, n) > 1 - 1e-6 && Math.abs(p.d - faces[s.face].d) < 1e-6);
      if (f < 0) return -1;
      const inside = s.verts.every((v) => {
        const w = rotateVec3(m, v);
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
