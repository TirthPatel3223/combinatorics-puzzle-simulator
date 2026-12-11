/**
 * A two-phase Square-1 solver, used to make random-state scrambles as the WCA's scrambler does: draw a
 * position uniformly from all those whose slice is free, solve it, and play the solution backwards.
 *
 * Phase 1 brings both layers to squares, with an exact table over the 3678 sliceable shapes and the one
 * parity bit that square shape cannot change. Phase 2 solves the pieces without leaving square layers,
 * by iterative deepening over "turn, then slash", pruned with one table for the corners and one for the
 * edges. Distances are counted in slashes throughout.
 */

import { type Move, PIECES, SLASH, Square1State, turn } from './state';

export type Random = () => number;

const randomInt = (random: Random, n: number) => Math.floor(random() * n);

// ---------------------------------------------------------------- shapes (phase 1)

/** Bit i: a piece starts at slot i. A ring is sliceable when pieces start at slots 0 and 6. */
type Mask = number;
const bit = (m: Mask, i: number) => (m >> (i % 12)) & 1;
const rotateMask = (m: Mask, by: number): Mask => ((m << by) | (m >> (12 - by))) & 0xfff;
const sliceable = (m: Mask) => bit(m, 0) === 1 && bit(m, 6) === 1;
const pieceCount = (m: Mask) => m.toString(2).replace(/0/g, '').length;

const RINGS: readonly Mask[] = Array.from({ length: 4096 }, (_, m) => m).filter(
  (m) => sliceable(m) && Array.from({ length: 12 }, (_, i) => bit(m, i) | bit(m, i + 1)).every((v) => v === 1),
);

/** Squares: corners and edges alternate, a corner first (A) or an edge first (B). */
const SQUARE_A: Mask = 0b101101101101;
const SQUARE_B: Mask = 0b011011011011;

function ringMask(ring: readonly number[]): Mask {
  let m = 0;
  for (let i = 0; i < 12; i++) if (ring[i] !== ring[(i + 11) % 12]) m |= 1 << i;
  return m;
}

/** A ring with the given shape, holding pieces numbered by `next`. */
function labelledRing(mask: Mask, next: (corner: boolean) => number): number[] {
  const ring = new Array<number>(12);
  for (let i = 0; i < 12; i++) {
    if (!bit(mask, i)) continue;
    const corner = !bit(mask, i + 1);
    const id = next(corner);
    ring[i] = id;
    if (corner) ring[(i + 1) % 12] = id;
  }
  return ring;
}

/** The pieces of both rings in reading order: top from slot 0, then bottom. */
function reading(top: readonly number[], bottom: readonly number[]): number[] {
  const out: number[] = [];
  for (const ring of [top, bottom]) {
    for (let i = 0; i < 12; i++) if (ring[i] !== ring[(i + 11) % 12]) out.push(ring[i]);
  }
  return out;
}

function permutationParity(p: readonly number[]): number {
  let parity = 0;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) parity ^= 1;
  return parity;
}

/** The home number of a corner (or edge) among the corners (or edges), in solved reading order. */
const HOME_INDEX: readonly number[] = (() => {
  const solved = Square1State.solved();
  const count = [0, 0];
  const out = new Array<number>(PIECES.length);
  for (const id of reading(solved.top, solved.bottom)) out[id] = count[PIECES[id].corner ? 0 : 1]++;
  return out;
})();

/** Corner and edge permutations of a position, in reading order. */
function permutations(top: readonly number[], bottom: readonly number[]): { corners: number[]; edges: number[] } {
  const corners: number[] = [];
  const edges: number[] = [];
  for (const id of reading(top, bottom)) (PIECES[id].corner ? corners : edges).push(HOME_INDEX[id]);
  return { corners, edges };
}

interface ShapeTables {
  readonly shapes: readonly (readonly [Mask, Mask])[];
  readonly index: Map<number, number>;
  /** For shape s, the "turn, then slash" moves: [x, y, new shape, parity flip] repeated. */
  readonly moves: readonly Int16Array[];
  /** Slashes still needed to reach squares, by shape * 2 + parity. */
  readonly distance: Int8Array;
}

const shapeKey = (top: Mask, bottom: Mask) => (top << 12) | bottom;

function buildShapeTables(): ShapeTables {
  const shapes: [Mask, Mask][] = [];
  for (const t of RINGS) for (const b of RINGS) if (pieceCount(t) + pieceCount(b) === 16) shapes.push([t, b]);
  const index = new Map(shapes.map(([t, b], i) => [shapeKey(t, b), i]));

  const moves = shapes.map(([t, b]) => {
    const out: number[] = [];
    // Number the corners 100+ and the edges 200+ in reading order, and see how a move reorders them.
    let corners = 0;
    let edges = 0;
    const next = (corner: boolean) => (corner ? 100 + corners++ : 200 + edges++);
    const top = labelledRing(t, next);
    const bottom = labelledRing(b, next);
    for (let x = 0; x < 12; x++) {
      const rt = rotateMask(t, x);
      if (!sliceable(rt)) continue;
      const turnedTop = top.map((_, i) => top[(i - x + 12) % 12]);
      for (let y = 0; y < 12; y++) {
        const rb = rotateMask(b, y);
        if (!sliceable(rb)) continue;
        const turnedBottom = bottom.map((_, i) => bottom[(i - y + 12) % 12]);
        const newTop = [...turnedBottom.slice(0, 6), ...turnedTop.slice(6)];
        const newBottom = [...turnedTop.slice(0, 6), ...turnedBottom.slice(6)];
        const order = reading(newTop, newBottom);
        const parity =
          permutationParity(order.filter((p) => p < 200)) ^ permutationParity(order.filter((p) => p >= 200));
        out.push(x, y, index.get(shapeKey(ringMask(newTop), ringMask(newBottom)))!, parity);
      }
    }
    return Int16Array.from(out);
  });

  // Breadth-first backwards from every square position with the parity phase 2 needs.
  const reverse: number[][] = Array.from({ length: shapes.length * 2 }, () => []);
  moves.forEach((list, s) => {
    for (let k = 0; k < list.length; k += 4) {
      for (let p = 0; p < 2; p++) reverse[list[k + 2] * 2 + (p ^ list[k + 3])].push(s * 2 + p);
    }
  });
  const distance = new Int8Array(shapes.length * 2).fill(-1);
  let frontier: number[] = [];
  shapes.forEach(([t, b], s) => {
    const a = (m: Mask) => (m === SQUARE_A ? 0 : m === SQUARE_B ? 1 : -1);
    if (a(t) < 0 || a(b) < 0) return;
    const goal = s * 2 + ((1 + a(t) + a(b)) & 1);
    distance[goal] = 0;
    frontier.push(goal);
  });
  for (let d = 1; frontier.length; d++) {
    const next: number[] = [];
    for (const v of frontier) {
      for (const u of reverse[v]) {
        if (distance[u] >= 0) continue;
        distance[u] = d;
        next.push(u);
      }
    }
    frontier = next;
  }
  return { shapes, index, moves, distance };
}

// ---------------------------------------------------------------- pieces in square layers (phase 2)

const PERMS = 40320;
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];

function rankOf(p: readonly number[]): number {
  let rank = 0;
  for (let i = 0; i < 8; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 8; j++) if (p[j] < p[i]) smaller++;
    rank += smaller * FACT[7 - i];
  }
  return rank;
}

function permutationOf(rank: number): number[] {
  const left = [0, 1, 2, 3, 4, 5, 6, 7];
  const out: number[] = [];
  let r = rank;
  for (let i = 7; i >= 0; i--) {
    out.push(...left.splice(Math.floor(r / FACT[i]), 1));
    r %= FACT[i];
  }
  return out;
}

interface PermTables {
  /** Cycle the top four (or bottom four) along by n places: [n][rank]. */
  readonly top: readonly Uint16Array[];
  readonly bottom: readonly Uint16Array[];
  /** The slash: the first two of the top four trade with the first two of the bottom four. */
  readonly slash: Uint16Array;
}

function buildPermTables(): PermTables {
  const table = (f: (p: number[]) => number[]) => {
    const out = new Uint16Array(PERMS);
    for (let r = 0; r < PERMS; r++) out[r] = rankOf(f(permutationOf(r)));
    return out;
  };
  const cycle = (from: number, n: number) =>
    table((p) => p.map((v, i) => (i >= from && i < from + 4 ? p[from + ((i - from - n + 4) % 4)] : v)));
  return {
    top: [0, 1, 2, 3].map((n) => cycle(0, n)),
    bottom: [0, 1, 2, 3].map((n) => cycle(4, n)),
    slash: table((p) => [p[4], p[5], p[2], p[3], p[0], p[1], p[6], p[7]]),
  };
}

/*
 * A layer's alignment a is 0 when a corner comes first and 1 when an edge does. Turning it along by k
 * pieces moves ceil(k/2) of one kind and floor(k/2) of the other, and flips a when k is odd.
 */
const cornerSteps = (a: number, k: number) => (a ? (k + 1) >> 1 : k >> 1) & 3;
const edgeSteps = (a: number, k: number) => (a ? k >> 1 : (k + 1) >> 1) & 3;
/** The 30° steps that move k pieces round a square layer. */
const slotsFor = (a: number, k: number) => 3 * (k >> 1) + (k & 1 ? (a ? 2 : 1) : 0);

const SOLVED_PERM = 0;
const stateIndex = (perm: number, aTop: number, aBottom: number, mid: number) =>
  perm * 8 + aTop * 4 + aBottom * 2 + mid;

/** Slashes needed to solve one kind of piece (corners or edges), by stateIndex. */
function buildPruning(perms: PermTables, steps: (a: number, k: number) => number): Int8Array {
  const distance = new Int8Array(PERMS * 8).fill(-1);
  let frontier: number[] = [];
  let next: number[] = [];
  /** Mark a position and all 64 turns of it, which are the same number of slashes away. */
  const mark = (perm: number, aTop: number, aBottom: number, mid: number, d: number) => {
    for (let kt = 0; kt < 8; kt++) {
      for (let kb = 0; kb < 8; kb++) {
        const p = perms.bottom[steps(aBottom, kb)][perms.top[steps(aTop, kt)][perm]];
        const i = stateIndex(p, aTop ^ (kt & 1), aBottom ^ (kb & 1), mid);
        if (distance[i] >= 0) continue;
        distance[i] = d;
        next.push(i);
      }
    }
  };
  mark(SOLVED_PERM, 0, 1, 0, 0);
  for (let d = 1; next.length; d++) {
    frontier = next;
    next = [];
    for (const i of frontier) {
      const aTop = (i >> 2) & 1;
      const aBottom = (i >> 1) & 1;
      if (aTop !== aBottom) continue;
      const perm = perms.slash[i >> 3];
      const mid = (i & 1) ^ 1;
      if (distance[stateIndex(perm, aTop, aBottom, mid)] < 0) mark(perm, aTop, aBottom, mid, d);
    }
  }
  return distance;
}

export interface Tables {
  readonly shape: ShapeTables;
  readonly perms: PermTables;
  readonly corners: Int8Array;
  readonly edges: Int8Array;
}

let cached: Tables | null = null;

/** The lookup tables, built once (a few hundred milliseconds). */
export function tables(): Tables {
  if (cached) return cached;
  const perms = buildPermTables();
  cached = {
    shape: buildShapeTables(),
    perms,
    corners: buildPruning(perms, cornerSteps),
    edges: buildPruning(perms, edgeSteps),
  };
  return cached;
}

// ---------------------------------------------------------------- random positions

function shuffled(random: Random): number[] {
  const out = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let i = 7; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A position drawn uniformly from every position in which the slice is free. */
export function randomState(random: Random = Math.random): Square1State {
  const { shapes } = tables().shape;
  const [topMask, bottomMask] = shapes[randomInt(random, shapes.length)];
  const cornerIds: number[] = [];
  const edgeIds: number[] = [];
  PIECES.forEach((p, id) => (p.corner ? cornerIds : edgeIds).push(id));
  const corners = shuffled(random);
  const edges = shuffled(random);
  let c = 0;
  let e = 0;
  const next = (corner: boolean) => (corner ? cornerIds[corners[c++]] : edgeIds[edges[e++]]);
  const top = labelledRing(topMask, next);
  const bottom = labelledRing(bottomMask, next);
  return new Square1State(top, bottom, random() < 0.5);
}

// ---------------------------------------------------------------- the search

/** One random shortest way to square layers: a list of moves, and the position it leaves. */
function toSquares(start: Square1State, random: Random): { moves: Move[]; state: Square1State; slashes: number } {
  const { shape } = tables();
  const state = start.clone();
  const moves: Move[] = [];
  const { corners, edges } = permutations(state.top, state.bottom);
  let parity = permutationParity(corners) ^ permutationParity(edges);
  const found = shape.index.get(shapeKey(ringMask(state.top), ringMask(state.bottom)));
  if (found === undefined) throw new Error('The solver needs a position with a free slice');
  let s: number = found;
  let slashes = 0;
  while (shape.distance[s * 2 + parity] > 0) {
    const list = shape.moves[s];
    const better: number[] = [];
    for (let k = 0; k < list.length; k += 4) {
      if (shape.distance[list[k + 2] * 2 + (parity ^ list[k + 3])] === shape.distance[s * 2 + parity] - 1) better.push(k);
    }
    const k = better[randomInt(random, better.length)];
    for (const m of [turn(list[k], list[k + 1]), SLASH]) {
      if (m.kind === 'turn' && !m.top && !m.bottom) continue;
      moves.push(m);
      state.apply(m);
    }
    s = list[k + 2];
    parity ^= list[k + 3];
    slashes++;
  }
  return { moves, state, slashes };
}

/** Moves solving a square-layered position with fewer than `limit` slashes, or null. */
function solveSquares(state: Square1State, limit: number, budget: number): { moves: Move[]; slashes: number } | null {
  const { perms, corners, edges } = tables();
  const p = permutations(state.top, state.bottom);
  const cp = rankOf(p.corners);
  const ep = rankOf(p.edges);
  const alignment = (ring: readonly number[]) => (PIECES[ring[0]].corner ? 0 : 1);
  const aTop = alignment(state.top);
  const aBottom = alignment(state.bottom);
  const mid = state.flipped ? 1 : 0;
  const path: number[] = [];
  let nodes = 0;
  let found: Move[] | null = null;

  const search = (c: number, e: number, at: number, ab: number, m: number, left: number, after: boolean): boolean => {
    if (++nodes > budget) return false;
    if (left === 0) {
      // Only turns remain: find the one that puts everything home.
      if (m !== 0) return false;
      for (let kt = 0; kt < 8; kt++) {
        for (let kb = 0; kb < 8; kb++) {
          if ((at ^ (kt & 1)) !== 0 || (ab ^ (kb & 1)) !== 1) continue;
          if (perms.bottom[cornerSteps(ab, kb)][perms.top[cornerSteps(at, kt)][c]] !== SOLVED_PERM) continue;
          if (perms.bottom[edgeSteps(ab, kb)][perms.top[edgeSteps(at, kt)][e]] !== SOLVED_PERM) continue;
          path.push(at, kt, ab, kb);
          return true;
        }
      }
      return false;
    }
    for (let kt = 0; kt < 8; kt++) {
      // The slice keeps both layers square only when they are aligned alike.
      for (let kb = (at ^ ab ^ kt) & 1; kb < 8; kb += 2) {
        if (after && !kt && !kb) continue;
        const nt = at ^ (kt & 1);
        const nb = ab ^ (kb & 1);
        const nc = perms.slash[perms.bottom[cornerSteps(ab, kb)][perms.top[cornerSteps(at, kt)][c]]];
        if (corners[stateIndex(nc, nt, nb, m ^ 1)] > left - 1) continue;
        const ne = perms.slash[perms.bottom[edgeSteps(ab, kb)][perms.top[edgeSteps(at, kt)][e]]];
        if (edges[stateIndex(ne, nt, nb, m ^ 1)] > left - 1) continue;
        path.push(at, kt, ab, kb);
        if (search(nc, ne, nt, nb, m ^ 1, left - 1, true)) return true;
        path.length -= 4;
        if (nodes > budget) return false;
      }
    }
    return false;
  };

  const lower = Math.max(corners[stateIndex(cp, aTop, aBottom, mid)], edges[stateIndex(ep, aTop, aBottom, mid)]);
  let slashes = lower;
  for (; slashes < limit; slashes++) {
    path.length = 0;
    // The slash count keeps the parity of the middle layer.
    if ((slashes & 1) !== mid) continue;
    if (search(cp, ep, aTop, aBottom, mid, slashes, false)) {
      found = [];
      for (let k = 0; k < path.length; k += 4) {
        const m = turn(slotsFor(path[k], path[k + 1]), slotsFor(path[k + 2], path[k + 3]));
        if (m.kind === 'turn' && (m.top || m.bottom)) found.push(m);
        if (k + 4 < path.length) found.push(SLASH);
      }
      break;
    }
    if (nodes > budget) break;
  }
  return found ? { moves: found, slashes } : null;
}

export interface SolveOptions {
  /** How many different ways to square layers to try; the shortest total wins. */
  readonly attempts?: number;
  readonly random?: Random;
}

/** Moves that solve a position whose slice is free. Not shortest, but short. */
export function solve(start: Square1State, { attempts = 12, random = Math.random }: SolveOptions = {}): Move[] {
  let best: Move[] | null = null;
  let bestSlashes = 40;
  for (let i = 0; i < attempts || !best; i++) {
    const first = toSquares(start, random);
    // The budget keeps a hopeless attempt short; another way into square layers is usually easier.
    const second = solveSquares(first.state, bestSlashes - first.slashes, i < attempts ? 200_000 : 5_000_000);
    if (second) {
      best = [...first.moves, ...second.moves];
      bestSlashes = first.slashes + second.slashes;
    }
    if (i > attempts + 20) throw new Error('No solution found');
  }
  return best;
}
