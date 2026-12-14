import { type Vec3, add, mat3Vec, scale } from '../puzzle/vec';
import { MM } from './config';
import { type Body, bodiesOverlap, sweep45Hits, thinPressed, wingHullPoints } from './collide';
import {
  CELL_HOME,
  CUBE_NORMAL,
  HALVES,
  HOME_SLOT_KEYS,
  WINGS,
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
  wingMatrix,
} from './geometry';

/**
 * A move of the Discrete Pyraminx.
 *
 *  - `edge`: the bar on one cube face (one tetrahedron edge) turns in its plane. `steps` are 45 degree
 *    steps, positive = anticlockwise seen from outside the face. Always possible.
 *  - `core`: a half layer of the 2x2x2 core turns about `axis` (0 = x, 1 = y, 2 = z) on its `side`.
 *    `quarters` are right-handed 90 degree turns about +axis. It carries the cells on that side, every half
 *    edge of its own face and the half edges of the four side faces that point into that layer. It is only
 *    possible while no half edge on a side face lies across the axis: each points straight along it or
 *    diagonally into one layer (then the plane passes between the two halves of the bar). With diagonal bars
 *    the small wings have to spring past each other (the real puzzle "catches a bit"), and a turn from such a
 *    pose can leave a bar bent (its halves 90 degrees apart) with two wings pressed together; blades and caps
 *    never pass anything.
 */
export type Move =
  | { readonly kind: 'edge'; readonly face: number; readonly steps: number }
  | { readonly kind: 'core'; readonly axis: number; readonly side: 1 | -1; readonly quarters: number };

export const invertMove = (m: Move): Move =>
  m.kind === 'edge' ? { ...m, steps: -m.steps } : { ...m, quarters: -m.quarters };

export type MoveCheck =
  | {
      readonly ok: true;
      /** What turns: blades (by half id), wings (by wing id) and core cells (by octant). */
      readonly halves: readonly number[];
      readonly wings: readonly number[];
      readonly cells: readonly number[];
    }
  | {
      readonly ok: false;
      /** `align`: a core turn with a side bar across the axis; `collide`: a piece is in the way of the turn. */
      readonly reason: 'align' | 'collide' | 'none';
      /** Blades (by half id) that stop the move. */
      readonly blockers: readonly number[];
      /** Wings (by wing id) and core cells (by id) that stop it. */
      readonly blockerWings?: readonly number[];
      readonly blockerCells?: readonly number[];
    };

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** The 24 orders of four things. */
const PERMS4: readonly number[][] = (() => {
  const out: number[][] = [];
  const go = (rest: number[], acc: number[]) => (rest.length ? rest.forEach((x, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, x])) : out.push(acc));
  go([0, 1, 2, 3], []);
  return out;
})();

/** Centre of every wing in the solved pose (a core turn takes a wing to the side its centre is on). */
const WING_CENTRE: readonly Vec3[] = WINGS.map((w) => {
  const ps = wingHullPoints(w.id);
  return scale(ps.reduce((a, p) => add(a, p), [0, 0, 0] as Vec3), 1 / ps.length) as Vec3;
});
const WING_POINTS: readonly Vec3[][] = WINGS.map((w) => wingHullPoints(w.id));

/**
 * A wing standing across a turning plane by more than this on both sides (model units, 2 mm) flexes: the real
 * wings reach from an edge midpoint to a blade's foot, right across the line where a core plane meets the face,
 * so in a core turn they ride over the passing blades (the puzzle is "loose and floppy" there).
 */
const FLEX_REACH = 2 * MM;

/**
 * How the wings slide round their bar centres after a core turn. Round each bar centre the four wings are quarter
 * wedges, one per quarter, meeting edge to edge, and each blade lies along a border between two of them. A core turn
 * can bring a wing into a quarter that is taken and leave another quarter empty; then the wings slide round (45
 * degree steps about the bar axis) until each quarter holds one again: the fewest steps, neighbours of opposite hand
 * (as they sit at home), and on a tie the chain moves the + way (the hand +1 wing of a shared quarter moves on, as on
 * the real puzzle). Returns the steps (positive: about the +face normal) of each wing that moves, or null when some
 * bar centre cannot hold its wings (blades not on quarter borders, or not four wings).
 */
export function settleWings(wings: readonly Slot[], halves: readonly Slot[]): { wing: number; steps: number }[] | null {
  const out: { wing: number; steps: number }[] = [];
  for (let f = 0; f < 6; f++) {
    const ws = wings.flatMap((s, w) => (s.face === f ? [w] : []));
    const ks = ws.map((w) => mod(wings[w].dir + WINGS[w].hand, 8));
    // a wing never sits centred under a blade (its wedge would cut the blade's root)
    const blades = new Set(halves.filter((s) => s.face === f).map((s) => s.dir));
    const valid = (pos: readonly number[]) =>
      pos.every((a, i) => !blades.has(a) && pos.every((b, j) => i === j || Math.abs(mod(a - b + 4, 8) - 4) >= 2));
    if (ws.length !== 4) return null;
    if (valid(ks)) continue;
    let best: { cost: number; alt: number; back: number; deltas: number[] } | null = null;
    for (const p of [0, 1])
      for (const perm of PERMS4) {
        const target = perm.map((i) => p + 2 * i);
        if (target.some((t) => blades.has(t))) continue;
        const deltas = ks.map((k, i) => mod(target[i] - k + 3, 8) - 3);
        const cost = deltas.reduce((a, d) => a + Math.abs(d), 0);
        const handAt = new Map(target.map((t, i) => [t, WINGS[ws[i]].hand]));
        const alt = [0, 1, 2, 3].every((i) => handAt.get(p + 2 * i) !== handAt.get(mod(p + 2 * i + 2, 8))) ? 0 : 1;
        const back = deltas.reduce((a, d) => a + d, 0) > 0 ? 0 : 1;
        if (!best || cost < best.cost || (cost === best.cost && (alt < best.alt || (alt === best.alt && back < best.back))))
          best = { cost, alt, back, deltas };
      }
    if (!best) return null;
    best.deltas.forEach((d, i) => d && out.push({ wing: ws[i], steps: d }));
  }
  return out;
}

/**
 * The position of every part: where each of the 12 blades (half edges) and each of the 24 wings is, and which core
 * cell is in each octant. A wing's place is the slot of the blade it would sit beside (see WINGS).
 */
export class DiscreteState {
  /**
   * Where every wing sits: its place in `rigid` slid round its bar centre so that the four wings there are one per
   * quarter (see settleWings). Collisions, drawing and picking use these.
   */
  readonly wings: Slot[];

  private constructor(
    readonly halves: Slot[],
    /**
     * Where the turns alone carry every wing, with no sliding: the true state. A core turn turns these rigidly and
     * takes the wings by the side of the plane they are on here; turning about an axis keeps every height along
     * it, so four quarter turns (or a turn and its inverse) always come back.
     */
    readonly rigid: Slot[],
    readonly cells: number[],
  ) {
    this.wings = rigid.map((s) => ({ ...s }));
    this.resettle();
  }

  static solved(): DiscreteState {
    return new DiscreteState(
      HALVES.map((h) => ({ ...h.home })),
      WINGS.map((w) => ({ ...w.home })),
      [...CELL_HOME],
    );
  }

  clone(): DiscreteState {
    return new DiscreteState(
      this.halves.map((s) => ({ ...s })),
      this.rigid.map((s) => ({ ...s })),
      [...this.cells],
    );
  }

  /** Recompute the settled wing places from the rigid ones. */
  private resettle(): void {
    this.rigid.forEach((s, w) => (this.wings[w] = { ...s }));
    for (const { wing, steps } of settleWings(this.rigid, this.halves) ?? []) {
      const s = this.rigid[wing];
      this.wings[wing] = { face: s.face, dir: mod(s.dir + steps, 8) };
    }
  }

  /** Blades (half edges) currently on a cube face. */
  onFace(face: number): number[] {
    return this.halves.flatMap((s, id) => (s.face === face ? [id] : []));
  }

  /** Wings currently on a cube face (they turn with that face's bar). */
  wingsOnFace(face: number): number[] {
    return this.wings.flatMap((s, id) => (s.face === face ? [id] : []));
  }

  /** Direction vector (integer) of a half edge. */
  dirOf(id: number): Vec3 {
    const s = this.halves[id];
    return dirVec(s.face, s.dir);
  }

  /** Where a wing's centre is now. */
  wingCentre(id: number): Vec3 {
    return mat3Vec(wingMatrix(id, this.wings[id]), WING_CENTRE[id]);
  }

  /**
   * The wings a core turn of the `side` half about `axis` takes: those whose centre is on that side, in their rigid
   * places (not necessarily their blade's side). Heights along the axis do not change as it turns, so every turn
   * about the axis takes the same wings.
   */
  coreWings(axis: number, side: number): number[] {
    return this.rigid.flatMap((r, w) => {
      const f = r.face;
      if (faceAxis(f) === axis) return faceSide(f) === side ? [w] : [];
      return Math.sign(mat3Vec(wingMatrix(w, r), WING_CENTRE[w])[axis]) === side ? [w] : [];
    });
  }

  /** Wings standing across the core plane of `axis` (they flex in a core turn about it). */
  flexingWings(axis: number): number[] {
    return this.wings.flatMap((s, w) => {
      const m = wingMatrix(w, s);
      let lo = Infinity;
      let hi = -Infinity;
      for (const p of WING_POINTS[w]) {
        const v = mat3Vec(m, p)[axis];
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      return lo < -FLEX_REACH && hi > FLEX_REACH ? [w] : [];
    });
  }

  check(m: Move): MoveCheck {
    if (m.kind === 'edge') {
      if (m.steps === 0) return { ok: false, reason: 'none', blockers: [] };
      const sg = Math.sign(m.steps);
      const turned = (s: Slot, k: number): Slot => ({ face: m.face, dir: mod(s.dir + sg * k, 8) });
      return this.sweep(this.onFace(m.face), this.wingsOnFace(m.face), [], m.steps > 0 ? m.face : m.face ^ 1, Math.abs(m.steps), turned, false);
    }
    const { axis, side } = m;
    if (mod(m.quarters, 4) === 0) return { ok: false, reason: 'none', blockers: [] };
    const moving: number[] = [];
    const blockers: number[] = [];
    this.halves.forEach((s, id) => {
      if (faceAxis(s.face) === axis) {
        if (faceSide(s.face) === side) moving.push(id);
        return;
      }
      const d = dirVec(s.face, s.dir);
      // Pointing into one layer (straight along the axis or diagonally): the blade lies wholly on one side of the
      // plane. Lying across the axis it straddles the plane and locks the core.
      if (d[axis] === 0) blockers.push(id);
      else if (d[axis] === side) moving.push(id);
    });
    if (blockers.length) return { ok: false, reason: 'align', blockers };
    const wings = this.coreWings(axis, side);
    const cells: number[] = [];
    this.cells.forEach((_, o) => {
      if (octantSigns(o)[axis] === side) cells.push(o);
    });
    // Each 45 degree segment of the turn is tested from the piece's starting place, rotated k segments on; thin
    // parts (wings, cap slabs) may spring past each other on the way.
    // The wings must be able to settle afterwards: four quarter wedges round every bar centre, blades on their borders.
    {
      const q = mod(m.quarters, 4);
      const movingW = new Set(wings);
      const movingB = new Set(moving);
      const endWings = this.rigid.map((s, w) => (movingW.has(w) ? this.turnedSlot(s, axis, q) : s));
      const endHalves = this.halves.map((s, h) => (movingB.has(h) ? this.turnedSlot(s, axis, q) : s));
      if (!settleWings(endWings, endHalves)) {
        const bladeFaces = new Set<number>();
        for (let f = 0; f < 6; f++) {
          const dirs = endHalves.filter((s) => s.face === f).map((s) => s.dir % 2);
          if (new Set(dirs).size > 1) bladeFaces.add(f);
        }
        const blockers = this.halves.flatMap((_, h) => (bladeFaces.has(endHalves[h].face) ? [h] : []));
        return { ok: false, reason: 'collide', blockers };
      }
    }
    const flexing = new Set(this.flexingWings(axis));
    const swept = this.sweep(moving, wings, cells, 2 * axis + (m.quarters > 0 ? 0 : 1), 2 * Math.abs(m.quarters), (s) => s, true, flexing);
    if (!swept.ok) return swept;
    // Blades must not end up jammed into anything (thin parts may stay pressed together).
    const q = mod(m.quarters, 4);
    const movingH = new Set(moving);
    const movingW = new Set(wings);
    const jammed = new Set<number>();
    const jammedWings = new Set<number>();
    const stillBodies: { body: Body; half?: number; wing?: number }[] = [
      ...this.halves.flatMap((t, j) => (movingH.has(j) ? [] : [{ body: { kind: 'blade', slot: t } as Body, half: j }])),
      ...this.wings.flatMap((t, j) => (movingW.has(j) ? [] : [{ body: { kind: 'wing', slot: t, hand: WINGS[j].hand } as Body, wing: j }])),
    ];
    const ends: Body[] = [
      ...moving.map((id): Body => ({ kind: 'blade', slot: this.turnedSlot(this.halves[id], axis, q) })),
      ...wings.map((w): Body => ({ kind: 'wing', slot: this.turnedSlot(this.wings[w], axis, q), hand: WINGS[w].hand })),
    ];
    const endWing = [...moving.map(() => -1), ...wings];
    ends.forEach((end, i) => {
      for (const st of stillBodies) {
        if (end.kind === 'wing' && st.body.kind === 'wing') continue;
        if (flexing.has(endWing[i]) || (st.wing !== undefined && flexing.has(st.wing))) continue;
        if (bodiesOverlap(end, st.body, true)) {
          if (st.half !== undefined) jammed.add(st.half);
          if (st.wing !== undefined) jammedWings.add(st.wing);
        }
      }
    });
    if (jammed.size || jammedWings.size) return { ok: false, reason: 'collide', blockers: [...jammed], blockerWings: [...jammedWings] };
    return swept;
  }

  /** Where a piece in `s` ends up after `q` quarter turns about the cube axis `axis`. */
  private turnedSlot(s: Slot, axis: number, q: number): Slot {
    const face = faceOfNormal(rotQuarters(axis, q, CUBE_NORMAL[s.face]));
    return { face, dir: dirIndex(face, rotQuarters(axis, q, dirVec(s.face, s.dir))) };
  }

  /**
   * Sweep the moving blades, wings and core cells (by octant) about `axisIndex` (see collide.ts: +x, -x, +y, ...)
   * through `segments` x 45 degrees and collect whatever stationary piece they hit. `moverAt(slot, k)` is a moving
   * piece's place at the start of segment k: for a bar turn the slot turned k steps (each segment then starts from a
   * slot), for a core turn the start slot itself (the segment index then says how far it has turned).
   */
  private sweep(
    halves: readonly number[],
    wings: readonly number[],
    cells: readonly number[],
    axisIndex: number,
    segments: number,
    moverAt: (s: Slot, k: number) => Slot,
    coreTurn: boolean,
    flexing: ReadonlySet<number> = new Set(),
  ): MoveCheck {
    const movingH = new Set(halves);
    const movingW = new Set(wings);
    const movingO = new Set(cells);
    type Still = { body: Body; half?: number; wing?: number; cell?: number };
    const still: Still[] = [
      ...this.halves.flatMap((t, j): Still[] => (movingH.has(j) ? [] : [{ body: { kind: 'blade', slot: t }, half: j }])),
      ...this.wings.flatMap((t, j): Still[] => (movingW.has(j) ? [] : [{ body: { kind: 'wing', slot: t, hand: WINGS[j].hand }, wing: j }])),
      ...this.cells.flatMap((c, o): Still[] => (c < 4 && !movingO.has(o) ? [{ body: { kind: 'post', octant: o }, cell: c }] : [])),
    ];
    const startBodies: Body[] = [
      ...halves.map((id): Body => ({ kind: 'blade', slot: this.halves[id] })),
      ...wings.filter((w) => !flexing.has(w)).map((w): Body => ({ kind: 'wing', slot: this.wings[w], hand: WINGS[w].hand })),
      ...cells.filter((o) => this.cells[o] < 4).map((o): Body => ({ kind: 'post', octant: o })),
    ];
    const hitH = new Set<number>();
    const hitW = new Set<number>();
    const hitC = new Set<number>();
    for (let k = 0; k < segments; k++) {
      const seg = coreTurn ? k : 0;
      for (const start of startBodies) {
        const body: Body = start.kind === 'post' ? start : { ...start, slot: moverAt(start.slot, k) };
        for (const t of still) {
          if (start.kind === 'post' && t.body.kind === 'post') continue;
          if (t.wing !== undefined && flexing.has(t.wing)) continue; // a flexing wing rides over whatever passes
          // thin parts may pass each other in a core turn, and slide apart again when already pressed together
          const flex = coreTurn || thinPressed(start, t.body);
          if (!sweep45Hits(body, axisIndex, seg, t.body, flex)) continue;
          if (t.half !== undefined) hitH.add(t.half);
          if (t.wing !== undefined) hitW.add(t.wing);
          if (t.cell !== undefined) hitC.add(t.cell);
        }
      }
    }
    if (hitH.size || hitW.size || hitC.size)
      return { ok: false, reason: 'collide', blockers: [...hitH], blockerWings: [...hitW], blockerCells: [...hitC] };
    return { ok: true, halves: [...halves], wings: [...wings], cells: [...cells] };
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
      for (const w of c.wings) this.rigid[w] = { face: m.face, dir: mod(this.rigid[w].dir + m.steps, 8) };
      this.resettle();
      return;
    }
    const q = mod(m.quarters, 4);
    for (const id of c.halves) this.halves[id] = this.turnedSlot(this.halves[id], m.axis, q);
    for (const w of c.wings) this.rigid[w] = this.turnedSlot(this.rigid[w], m.axis, q);
    const next = [...this.cells];
    for (const o of c.cells) next[octantIndex(rotQuarters(m.axis, q, octantSigns(o)))] = this.cells[o];
    this.cells.splice(0, 8, ...next);
    this.resettle();
  }

  /** Where a piece in `s` ends up after `q` quarter turns about the cube axis `axis`. */
  turnedSlotOf(s: Slot, axis: number, q: number): Slot {
    return this.turnedSlot(s, axis, q);
  }

  /** Every blade and wing is at home and every cap on its face. */
  isSolved(): boolean {
    const home = (s: Slot, h: Slot) => s.face === h.face && s.dir === h.dir;
    return this.halves.every((s, id) => home(s, HALVES[id].home)) && this.rigid.every((s, w) => home(s, WINGS[w].home)) && this.capsHome();
  }

  capsHome(): boolean {
    return this.cells.every((id, o) => id >= 4 || CELL_HOME[o] === id);
  }

  /** The outline is the plain tetrahedron: every bar lies along a tetrahedron edge (in either order). */
  isPyramid(): boolean {
    return this.halves.every((s) => HOME_SLOT_KEYS.has(slotKey(s)));
  }

  /** Half edges (blades) not in their own slot. */
  displaced(): number {
    return this.halves.filter((s, id) => s.face !== HALVES[id].home.face || s.dir !== HALVES[id].home.dir).length;
  }

  /** Identity of the state, for tests (the plain cells are interchangeable). */
  key(): string {
    return (
      this.halves.map((s) => s.face * 8 + s.dir).join(',') +
      '|' +
      this.rigid.map((s) => s.face * 8 + s.dir).join(',') +
      '|' +
      this.cells.map((c) => (c < 4 ? c : 'x')).join('')
    );
  }
}
