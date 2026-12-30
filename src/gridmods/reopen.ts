/**
 * Scrambles for the 3×3×5s of duos.ts. Turns of whole layers alone would never part the two halves of a piece, and the
 * half layers only turn while every cut corner and edge beside them lies flat and all four solid edges are in the middle.
 * So the scramble goes in rounds: turns of whole layers, then the shortest way to lay everything flat again, then turns
 * of half layers. That way is found by search: it is the first half of the two-phase method for the 3×3×3, with the solid
 * edges in the part of the middle layer's. Quarter turns of whole layers come last and shut the half layers.
 */

import { type Mat3, type Vec3, dot, mat3Vec, scale } from '../puzzle/vec';
import { type Model, frameOf } from './model';
import { parseTurns } from './notation';
import type { Rng } from './scramble';
import { State, type Turn, reduce } from './state';

type Cell = readonly [number, number, number];

const CORNERS: readonly Cell[] = [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z): Cell => [x, y, z])));
const at = (list: readonly Cell[], c: readonly number[]) => list.findIndex((o) => o.every((v, i) => v === c[i]));

/** Edges in a fixed order. */
const EDGES: readonly Cell[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Cell => [x, y, z]))).filter((c) => c.filter(Boolean).length === 2);

interface FaceTurn {
  readonly grip: number;
  readonly steps: number;
  /** Where the piece at a place goes, and which way its cut then lies. */
  readonly corner: readonly { readonly to: number; readonly cut: readonly number[] }[];
  readonly edge: readonly { readonly to: number; readonly cut: readonly number[] }[];
}

/** The 3×3×3 as far as its cuts matter: across which axis every corner and every edge is cut. */
interface Cuts {
  readonly corners: readonly number[];
  /** -1 for a solid edge. */
  readonly edges: readonly number[];
}

type Kind = 'corner' | 'edge';
/** Arrangements of the corners alone, or of the edges alone. */
interface Table {
  /** Its place in the other two lists, or -1 if no turns lead there. */
  readonly index: Int32Array;
  /** How many turns it is from lying flat. */
  readonly far: Int8Array;
  /** Where every turn leads. */
  readonly next: Int32Array;
}

export class Reopener {
  readonly faces: readonly number[];
  private readonly turns: readonly FaceTurn[];
  private readonly k: number;
  private readonly corners: Table;
  private readonly edges: Table;

  constructor(private readonly model: Model) {
    const { grips, axes, thin } = model.spec;
    if (!thin) throw new Error('Only for a 3×3×5');
    this.k = thin.k;
    // The six whole outer layers.
    this.faces = grips.flatMap((g, i) => (!g.odd && !Number.isFinite(g.axis === axes[g.k] ? g.hi : g.lo) && Math.abs(Number.isFinite(g.lo) ? g.lo : g.hi) < thin.cut - 1e-6 ? [i] : []));
    this.turns = this.faces.flatMap((grip) =>
      [1, 2, -1].map((steps): FaceTurn => {
        const g = grips[grip];
        const side = dot(g.axis, axes[g.k]) > 0 ? 1 : -1;
        const [a, b] = [(g.k + 1) % 3, (g.k + 2) % 3];
        // Clockwise seen from outside: a quarter turn back about the axis on the positive side.
        const quarters = (((-steps * side) % 4) + 4) % 4;
        const put = (c: readonly number[]) => {
          let v = [...c];
          for (let i = 0; i < quarters; i++) {
            const w = [...v];
            w[a] = 0 - v[b];
            w[b] = v[a];
            v = w;
          }
          return v;
        };
        const over = quarters % 2 ? [0, 1, 2].map((k) => (k === g.k ? k : 3 - g.k - k)) : [0, 1, 2];
        const moves = (list: readonly Cell[]) => list.map((c, i) => (c[g.k] === side ? { to: at(list, put(c)), cut: over } : { to: i, cut: [0, 1, 2] }));
        return { grip, steps, corner: moves(CORNERS), edge: moves(EDGES) };
      }),
    );
    this.corners = this.table('corner', CORNERS.map(() => this.k));
    this.edges = this.table('edge', EDGES.map((c) => (c[this.k] ? this.k : -1)));
  }

  /** A digit for a cut: for a corner its axis; for an edge 0 if solid, 1 along the thin axis or else the lower one, 2 across the other. */
  private digit(kind: Kind, place: number, cut: number): number {
    if (kind === 'corner') return cut;
    if (cut < 0) return 0;
    const c = EDGES[place];
    return cut === (c[this.k] ? this.k : c.findIndex(Boolean)) ? 1 : 2;
  }

  private code = (kind: Kind, cuts: readonly number[]) => cuts.reduce((n, c, i) => n * 3 + this.digit(kind, i, c), 0);

  /** Every arrangement that turns lead to from the flat one, by its distance. */
  private table(kind: Kind, flat: readonly number[]): Table {
    const n = flat.length;
    const half = n / 2;
    const size = 3 ** half;
    const list = kind === 'corner' ? CORNERS : EDGES;
    // What each half of the digits adds to the number after a turn.
    const adds = this.turns.map((t) =>
      [0, half].map((from) =>
        Int32Array.from({ length: size }, (_, code) => {
          let sum = 0;
          for (let i = half - 1, c = code; i >= 0; i--, c = Math.floor(c / 3)) {
            const place = from + i;
            const { to, cut } = t[kind][place];
            const axis = [0, 1, 2].find((k) => list[place][k] !== 0 && this.digit(kind, place, k) === c % 3) ?? -1;
            sum += 3 ** (n - 1 - to) * this.digit(kind, to, axis < 0 ? -1 : cut[axis]);
          }
          return sum;
        }),
      ),
    );
    const index = new Int32Array(size * size).fill(-1);
    const all = [this.code(kind, flat)];
    const far = [0];
    const next: number[] = [];
    index[all[0]] = 0;
    for (let i = 0; i < all.length; i++) {
      const low = all[i] % size;
      const high = (all[i] - low) / size;
      for (const [a, b] of adds) {
        const c = a[high] + b[low];
        if (index[c] < 0) {
          index[c] = all.length;
          all.push(c);
          far.push(far[i] + 1);
        }
        next.push(index[c]);
      }
    }
    return { index, far: Int8Array.from(far), next: Int32Array.from(next) };
  }

  /** Across which axes the pieces of a state are cut; null if a layer stands askew. */
  cutsOf(state: State): Cuts | null {
    const { spec, pieces } = this.model;
    const corners = CORNERS.map(() => -1);
    const edges = EDGES.map(() => -1);
    let square = true;
    pieces.forEach(({ block }, i) => {
      const frame = frameOf(spec, block.turn);
      const m: Mat3 = state.matrix(i);
      const to = (v: Vec3): number[] =>
        spec.axes.map((a) => {
          const x = dot(a, mat3Vec(m, v));
          if (Math.abs(x - Math.round(x)) > 1e-4) square = false;
          return Math.round(x) + 0;
        });
      const cell = [0, 1, 2].map((k) => (block.lo[k] > 0 ? 1 : block.hi[k] < 0 ? -1 : 0));
      const place = to(frame.reduce((s: Vec3, f, k) => scale(s, 1).map((v, j) => v + cell[k] * f[j]) as unknown as Vec3, [0, 0, 0]));
      const half = [0, 1, 2].find((k) => Math.min(Math.abs(block.lo[k]), Math.abs(block.hi[k])) > spec.thin!.cut - 1e-6 || (cell[k] !== 0 && Number.isFinite(block.lo[k] + block.hi[k])));
      const cut = half === undefined ? -1 : to(frame[half]).findIndex(Boolean);
      const size = cell.filter(Boolean).length;
      if (size === 3) corners[at(CORNERS, place)] = cut;
      else if (size === 2) edges[at(EDGES, place)] = cut;
    });
    return square ? { corners, edges } : null;
  }

  /** The shortest turns of whole layers after which the half layers are free. */
  solve(state: State, rng: Rng): Turn[] {
    const cuts = this.cutsOf(state);
    const { corners, edges } = this;
    const c0 = cuts ? corners.index[this.code('corner', cuts.corners)] : -1;
    const e0 = cuts ? edges.index[this.code('edge', cuts.edges)] : -1;
    if (c0 < 0 || e0 < 0) throw new Error('No turns lead to this state');
    const count = this.turns.length;
    // In a new order each time, so that not always the same of several shortest ways is found.
    const order = [...this.turns.keys()];
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const path: number[] = [];
    const { grips } = this.model.spec;
    const go = (c: number, e: number, left: number, last: number): boolean => {
      if (Math.max(corners.far[c], edges.far[e]) > left) return false;
      if (!left) return true;
      for (const t of order) {
        const g = this.turns[t].grip;
        // One layer never twice in a row, and two opposite ones in one order only.
        if (g === last || (last >= 0 && grips[g].k === grips[last].k && g < last)) continue;
        path.push(t);
        if (go(corners.next[c * count + t], edges.next[e * count + t], left - 1, g)) return true;
        path.pop();
      }
      return false;
    };
    for (let depth = 0; ; depth++) if (go(c0, e0, depth, -1)) break;
    return path.map((t) => ({ grip: this.turns[t].grip, steps: this.turns[t].steps }));
  }
}

const made = new WeakMap<Model, Reopener>();
export function reopenerOf(model: Model): Reopener {
  let hit = made.get(model);
  if (!hit) made.set(model, (hit = new Reopener(model)));
  return hit;
}

export interface Rounds {
  /** Rounds of whole-layer turns, laying flat, and half-layer turns. */
  readonly rounds: number;
  /** Whole-layer turns that start a round. */
  readonly mess: number;
  /** Turns of half layers, and half turns of the sides beside them, in a round. */
  readonly mix: number;
  /** Whole-layer turns at the end. */
  readonly last: number;
}
export const ROUNDS: Rounds = { rounds: 4, mess: 5, mix: 12, last: 18 };

export function duoScramble(model: Model, rng: Rng, { rounds, mess, mix, last }: Rounds = ROUNDS): Turn[] {
  const { grips, lead, thin } = model.spec;
  const tool = reopenerOf(model);
  const state = State.solved(model);
  const out: Turn[] = [];
  const meets = (a: number, b: number) => a === b || (grips[a].lo < grips[b].hi - 1e-9 && grips[b].lo < grips[a].hi - 1e-9);
  /** Where the turns about the last axis begin: they can change places, so two of one layer among them are one turn. */
  const run = () => {
    let from = out.length;
    while (from > 0 && grips[out[from - 1].grip].k === grips[out[out.length - 1].grip].k && !grips[out[from - 1].grip].odd) from--;
    return from;
  };
  const play = (t: Turn) => {
    if (!state.apply(t)) throw new Error('A scramble turn was blocked');
    const from = run();
    const i = out.findIndex((o, j) => j >= from && o.grip === t.grip);
    if (i < 0) {
      out.push(t);
      return;
    }
    const steps = reduce(grips[t.grip], out[i].steps + t.steps);
    if (steps) out[i] = { grip: t.grip, steps };
    else out.splice(i, 1);
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
  /** Random turns out of a list, none of them undoing or lengthening the one before. */
  const wander = (list: () => Turn, count: number) => {
    for (let n = 0; n < count; ) {
      const t = list();
      if (out.slice(run()).some((o) => grips[o.grip].k === grips[t.grip].k && meets(o.grip, t.grip))) continue;
      play(t);
      n++;
    }
  };
  const whole = () => ({ grip: pick(tool.faces), steps: pick([1, 2, -1]) });
  const halves = grips.flatMap((g, i) => (!g.odd && g.k === thin!.k && !(g.lo < 0 && g.hi > 0) && !tool.faces.includes(i) ? [i] : []));
  const ends = tool.faces.filter((g) => grips[g].k === thin!.k);
  const sides = tool.faces.filter((g) => grips[g].k !== thin!.k);
  // Everything stays flat: quarter turns about the thin axis, half turns about the others.
  const flat = (): Turn => {
    const x = rng();
    return x < 0.5 ? { grip: pick(halves), steps: pick([1, 2, -1]) } : x < 0.58 ? { grip: pick(ends), steps: pick([1, -1]) } : { grip: pick(sides), steps: 2 };
  };
  for (const name of lead) parseTurns(model, name).forEach(play);
  for (let r = 0; r < rounds; r++) {
    if (r || !halves.every((g) => state.canTurn(g))) {
      if (r) wander(whole, mess);
      tool.solve(state, rng).forEach(play);
    }
    wander(flat, mix);
  }
  wander(whole, last);
  return out;
}
