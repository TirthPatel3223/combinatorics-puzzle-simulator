import type { Vec3 } from '../puzzle/vec';
import {
  CELL_HOME,
  CUBE_NORMAL,
  HALVES,
  HOME_SLOT_KEYS,
  type Slot,
  dirIndex,
  dirVec,
  faceAxis,
  faceOfNormal,
  faceSide,
  octantIndex,
  octantSigns,
  rotQuarters,
  slotKey,
} from './geometry';

/**
 * A move of the Discrete Pyraminx.
 *
 *  - `edge`: the bar on one cube face (one tetrahedron edge) turns in its plane. `steps` are 45 degree
 *    steps, positive = anticlockwise seen from outside the face. Always possible.
 *  - `core`: a half layer of the 2x2x2 core turns about `axis` (0 = x, 1 = y, 2 = z) on its `side`.
 *    `quarters` are right-handed 90 degree turns about +axis. It carries the cells on that side, every half
 *    edge of its own face and the half edges of the four side faces that point into that layer; it is only
 *    possible while every half edge on a side face points along the axis.
 */
export type Move =
  | { readonly kind: 'edge'; readonly face: number; readonly steps: number }
  | { readonly kind: 'core'; readonly axis: number; readonly side: 1 | -1; readonly quarters: number };

export const invertMove = (m: Move): Move =>
  m.kind === 'edge' ? { ...m, steps: -m.steps } : { ...m, quarters: -m.quarters };

export type MoveCheck =
  | { readonly ok: true; readonly halves: readonly number[]; readonly cells: readonly number[] }
  | { readonly ok: false; readonly blockers: readonly number[] };

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** The position of every part: where each of the 12 half edges is, and which core cell is in each octant. */
export class DiscreteState {
  private constructor(
    readonly halves: Slot[],
    readonly cells: number[],
  ) {}

  static solved(): DiscreteState {
    return new DiscreteState(
      HALVES.map((h) => ({ ...h.home })),
      [...CELL_HOME],
    );
  }

  clone(): DiscreteState {
    return new DiscreteState(
      this.halves.map((s) => ({ ...s })),
      [...this.cells],
    );
  }

  /** Half edges currently on a cube face. */
  onFace(face: number): number[] {
    return this.halves.flatMap((s, id) => (s.face === face ? [id] : []));
  }

  /** Direction vector (integer) of a half edge. */
  dirOf(id: number): Vec3 {
    const s = this.halves[id];
    return dirVec(s.face, s.dir);
  }

  check(m: Move): MoveCheck {
    if (m.kind === 'edge') {
      if (m.steps === 0) return { ok: false, blockers: [] };
      return { ok: true, halves: this.onFace(m.face), cells: [] };
    }
    const { axis, side } = m;
    const moving: number[] = [];
    const blockers: number[] = [];
    this.halves.forEach((s, id) => {
      if (faceAxis(s.face) === axis) {
        if (faceSide(s.face) === side) moving.push(id);
        return;
      }
      const d = dirVec(s.face, s.dir);
      // Straight along the axis: the half edge lies wholly in one layer.
      if (Math.abs(d[axis]) === 1 && d[(axis + 1) % 3] === 0 && d[(axis + 2) % 3] === 0) {
        if (d[axis] === side) moving.push(id);
      } else blockers.push(id);
    });
    if (blockers.length) return { ok: false, blockers };
    const cells: number[] = [];
    this.cells.forEach((_, o) => {
      if (octantSigns(o)[axis] === side) cells.push(o);
    });
    return { ok: true, halves: moving, cells };
  }

  canMove(m: Move): boolean {
    return this.check(m).ok;
  }

  /** Apply a move that `check` accepted. */
  apply(m: Move): void {
    const c = this.check(m);
    if (!c.ok) throw new Error('blocked move');
    if (m.kind === 'edge') {
      for (const id of c.halves) this.halves[id] = { face: m.face, dir: mod(this.halves[id].dir + m.steps, 8) };
      return;
    }
    const q = mod(m.quarters, 4);
    for (const id of c.halves) {
      const s = this.halves[id];
      const face = faceOfNormal(rotQuarters(m.axis, q, CUBE_NORMAL[s.face]));
      this.halves[id] = { face, dir: dirIndex(face, rotQuarters(m.axis, q, dirVec(s.face, s.dir))) };
    }
    const next = [...this.cells];
    for (const o of c.cells) next[octantIndex(rotQuarters(m.axis, q, octantSigns(o)))] = this.cells[o];
    this.cells.splice(0, 8, ...next);
  }

  /** Every half edge is at its home slot and every cap on its face. */
  isSolved(): boolean {
    return this.isPyramid() && this.halves.every((s, id) => s.face === HALVES[id].home.face && s.dir === HALVES[id].home.dir) && this.capsHome();
  }

  capsHome(): boolean {
    return this.cells.every((id, o) => id >= 4 || CELL_HOME[o] === id);
  }

  /** The outline is the plain tetrahedron: every bar lies along a tetrahedron edge (in either order). */
  isPyramid(): boolean {
    return this.halves.every((s) => HOME_SLOT_KEYS.has(slotKey(s)));
  }

  /** Half edges not in their own slot. */
  displaced(): number {
    return this.halves.filter((s, id) => s.face !== HALVES[id].home.face || s.dir !== HALVES[id].home.dir).length;
  }

  /** Identity of the state, for tests (the plain cells are interchangeable). */
  key(): string {
    return (
      this.halves.map((s) => s.face * 8 + s.dir).join(',') + '|' + this.cells.map((c) => (c < 4 ? c : 'x')).join('')
    );
  }
}
