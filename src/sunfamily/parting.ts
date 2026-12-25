/**
 * The first part of the scramble: a search for turns that part the neighbours of the solved puzzle.
 *
 * At each step all short algorithms X Y, X Y X' and X Y X' Y' of two neighbouring faces are tried in
 * which the cut of Y runs between two pieces still together, and the one is played that gains most per
 * turn. What counts is chiefly the kites beside each edge, the pairs hardest to part: the cut runs
 * between them only while the kite's sticker lies flush with a face that can turn. Turns that ignore this
 * soon carry most edges off with two kites stuck to their folded side (47% of the pairs stayed together),
 * so a pair that is stuck costs extra, and the edges are parted before they leave.
 *
 * To be fast it keeps only the sticker pieces and one bit per face for each place.
 */

import { placesTogether, touchingPairs } from './mixing';
import { shapeKind } from './pieces';
import { type Model, type Move, ACROSS, INSIDE, SunState, invertMove } from './state';

export interface PartingOptions {
  /** Stop at this many turns. */
  readonly partingTurns: number;
  /** Cost of a stuck edge-kite pair on top of 1 for being together. */
  readonly stuck: number;
  /** Cost of any other pair still together. */
  readonly others: number;
  /** Share of the first turns tried at each step. */
  readonly tries: number;
  /** An algorithm is only used if this many faces can turn after it. */
  readonly openFaces: number;
  /** Independent searches, of which the best is kept. */
  readonly runs: number;
}

const STEPS = [1, -1, 2, -2, 3, -3, 4, -4, 5];

export function partNeighbours(model: Model, rand: () => number, o: PartingOptions): Move[] {
  const { faces } = model.geometry;
  const bits = (test: (node: number, face: number) => boolean) => {
    const memo: number[] = [];
    return (node: number) => (memo[node] ??= faces.reduce((m, _, f) => m | (test(node, f) ? 1 << f : 0), 0));
  };
  const holds = bits((n, f) => model.node(n).sides[f] === INSIDE);
  const across = bits((n, f) => model.node(n).sides[f] === ACROSS);
  const flush = bits((n, f) => model.node(n).sides[f] === INSIDE && model.rotationIn(n, f)[4] > 0.9999);

  const ids = model.pieces.flatMap((p, i) => (p.colors.length ? [i] : []));
  const index = new Map(ids.map((id, i) => [id, i]));
  // the edge-kite pairs first, the kite as their A
  const all = touchingPairs(model);
  const pairs = [...all.filter((p) => p.kind === 'edge-kite'), ...all.filter((p) => p.kind !== 'edge-kite')];
  const edgeKites = pairs.filter((p) => p.kind === 'edge-kite').length;
  const A = Int32Array.from(pairs, (p) => index.get(p.a)!);
  const B = Int32Array.from(pairs, (p) => index.get(p.b)!);
  const kite = Int32Array.from({ length: edgeKites }, (_, i) => (shapeKind(model.pieces[pairs[i].a].shape) === 'kite' ? A[i] : B[i]));

  interface Position {
    /** Place of each sticker piece, the faces that hold it, and those whose cut it lies across. */
    readonly at: Int32Array;
    readonly held: Int32Array;
    readonly over: Int32Array;
    readonly joined: Uint8Array;
    /** How many of the pairs other than edge-kite are together. */
    readonly others: number;
    /** Faces that cannot turn. */
    readonly blocked: number;
  }
  const turn = (p: Position, face: number, k: number): Position => {
    const bit = 1 << face;
    const at = p.at.slice();
    const held = p.held.slice();
    const over = p.over.slice();
    let blocked = 0;
    for (let i = 0; i < at.length; i++) {
      if (held[i] & bit) {
        const to = model.turned(at[i], face, k);
        at[i] = to;
        held[i] = holds(to);
        over[i] = across(to);
      }
      blocked |= over[i];
    }
    const joined = p.joined.slice();
    let others = p.others;
    // only a pair that the cut runs between can meet, and if it was together it parts
    for (let i = 0; i < joined.length; i++) {
      if (!((p.held[A[i]] ^ p.held[B[i]]) & bit)) continue;
      const now = !joined[i] && placesTogether(model, at[A[i]], at[B[i]], pairs[i]) ? 1 : 0;
      if (i >= edgeKites) others += now - joined[i];
      joined[i] = now;
    }
    return { at, held, over, joined, others, blocked };
  };
  const cost = (p: Position): number => {
    let sum = p.others * o.others;
    for (let i = 0; i < edgeKites; i++) if (p.joined[i]) sum += flush(p.at[kite[i]]) & ~p.blocked ? 1 : 1 + o.stuck;
    return sum;
  };
  const free = (p: Position): number => faces.reduce((n, _, f) => n + ((p.blocked >> f) & 1 ? 0 : 1), 0);

  const start = SunState.solved(model);
  const at = Int32Array.from(ids, (id) => start.place(id));
  const none = new Int32Array(at.length);
  const solved: Position = { at, held: at.map(holds), over: none, joined: new Uint8Array(pairs.length).fill(1), others: pairs.length - edgeKites, blocked: 0 };
  type Run = { readonly moves: readonly Move[]; readonly cost: number };
  const runs = Array.from({ length: o.runs }, run);
  return [...runs.reduce((a, b) => (b.cost < a.cost ? b : a)).moves];

  function run(): Run {
    let now = solved;
    const out: Move[] = [];
    let last = -1;
    /** No algorithm cuts a pair: any will do, with some chance in the choice. */
    let stray = false;
    for (let tries = 0; out.length < o.partingTurns && tries < 2 * o.partingTurns; tries++) {
      const before = cost(now);
      let best: { moves: Move[]; to: Position; rank: number } | null = null;
      const offer = (to: Position, ...moves: Move[]) => {
        if (free(to) < o.openFaces) return;
        const rank = (cost(to) - before) / moves.length + (stray ? 0.3 : 0.02) * rand();
        if (!best || rank < best.rank) best = { moves, to, rank };
      };
      faces.forEach((face, f) => {
        if (f === last || (now.blocked >> f) & 1) return;
        for (const k of STEPS) {
          if (rand() > o.tries) continue;
          const x: Move = { face: f, k };
          const p1 = turn(now, f, k);
          for (const { face: g } of face.neighbours) {
            if ((p1.blocked >> g) & 1) continue;
            let cuts = stray;
            for (let i = 0; i < edgeKites && !cuts; i++) cuts = p1.joined[i] === 1 && (((p1.held[A[i]] ^ p1.held[B[i]]) >> g) & 1) === 1;
            if (!cuts) continue;
            for (const k2 of STEPS) {
              if (rand() > (stray ? o.tries / 4 : 1)) continue;
              const y: Move = { face: g, k: k2 };
              const p2 = turn(p1, g, k2);
              offer(p2, x, y);
              if ((p2.blocked >> f) & 1) continue;
              const p3 = turn(p2, f, -k);
              offer(p3, x, y, invertMove(x));
              if ((p3.blocked >> g) & 1) continue;
              offer(turn(p3, g, -k2), x, y, invertMove(x), invertMove(y));
            }
          }
        }
      });
      const found = best as { moves: Move[]; to: Position } | null;
      if (!found) {
        stray = true;
        last = -1;
        continue;
      }
      stray = false;
      out.push(...found.moves);
      now = found.to;
      last = out[out.length - 1].face;
    }
    return { moves: out, cost: cost(now) };
  }
}
