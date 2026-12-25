/**
 * The scramble: real turns from solved, in three parts.
 *
 * 1. Short algorithms of two neighbouring faces: X Y, X Y X' or X Y X' Y', X and Y anything from 36° to
 *    180°. Random turns alone soon jam most faces and part neighbours slowly: after 1000 of them 42% of
 *    the edges' kites still sat beside their edge. So at each step every X and Y is tried on a copy, the
 *    pairs of solved neighbours that the cut of Y runs between are counted, and of the most promising
 *    ones the algorithm is played that parts most per turn and leaves nearly every face free.
 * 2. Phrases like the Sunminx's: an ordinary turn, a 36° or 108° turn of a face F, then turns of two
 *    neighbours of F, which now reach pieces they could not before.
 * 3. The jumbling walk all jumbling puzzles here end with (src/puzzle/jumble.ts).
 *
 * tools/sunfamily/mixing.gen.ts measures the result.
 */

import { jumbleWalk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { SCRAMBLE } from './config';
import { blockLabels, together, touchingPairs, worth } from './mixing';
import { type Model, type Move, SunState, invertMove } from './state';

export interface ScrambleStep {
  readonly move: Move;
  /** The pieces the turn carries (saves finding them again). */
  readonly moving: readonly number[];
}

const PLAIN = [2, -2, 4, -4];
const ODD = [1, -1, 3, -3];
const ANY = [1, -1, 2, -2, 3, -3, 4, -4, 5];

export function scramble(model: Model, seed: number, options: Partial<Record<keyof typeof SCRAMBLE, number>> = {}): ScrambleStep[] {
  const o = { ...SCRAMBLE, ...options };
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const near = model.geometry.faces.map((f) => f.neighbours.map((n) => n.face));
  const all = near.map((_, f) => f);
  let state = SunState.solved(model);
  const out: ScrambleStep[] = [];
  let last = -1;

  /** A random turn of one of `among` by one of `ks` that leaves enough faces free, on a copy of `from`. */
  const attempt = (from: SunState, among: readonly number[], ks: readonly number[], not: number) => {
    let pool = among.filter((f) => f !== not && from.canTurn(f));
    while (pool.length) {
      const move: Move = { face: pick(pool), k: pick(ks) };
      const next = from.clone();
      const moving = next.apply(move)!;
      if (next.freeFaces().length >= o.minFreeFaces) return { move, moving, next };
      pool = pool.filter((f) => f !== move.face);
    }
    return null;
  };
  const turn = (among: readonly number[], ks: readonly number[]): number => {
    const t = attempt(state, among, ks, last);
    if (!t) {
      last = -1;
      return -1;
    }
    out.push({ move: t.move, moving: t.moving });
    state = t.next;
    return (last = t.move.face);
  };

  for (let step = 0; step < o.algorithms; step++) {
    const joined = touchingPairs(model).filter((p) => together(state, p));
    // every X, then every neighbouring Y: how many joined pairs does the cut of Y run between?
    const plans: { x: Move; y: number; cut: number }[] = [];
    for (const f of all) {
      if (f === last || !state.canTurn(f)) continue;
      for (const k of ANY) {
        const after = state.clone();
        after.apply({ face: f, k });
        for (const y of near[f]) {
          if (!after.canTurn(y)) continue;
          let cut = 0;
          for (const p of joined) if (after.side(p.a, y) !== after.side(p.b, y)) cut += p.kind === 'edge-kite' ? o.edgeKite : 1;
          plans.push({ x: { face: f, k }, y, cut: cut + rand() });
        }
      }
    }
    plans.sort((a, b) => b.cut - a.cut);
    const before = worth(state, o.edgeKite);
    let best: { steps: ScrambleStep[]; state: SunState; rank: number } | null = null;
    for (const plan of plans.slice(0, o.choices)) {
      const { x } = plan;
      const y: Move = { face: plan.y, k: pick(ANY) };
      const moves = [x, y, invertMove(x), invertMove(y)].slice(0, 2 + Math.floor(3 * rand()));
      const next = state.clone();
      const steps: ScrambleStep[] = [];
      for (const move of moves) {
        const moving = next.apply(move);
        if (!moving) break;
        steps.push({ move, moving });
      }
      if (steps.length < moves.length || next.freeFaces().length < o.openFaces) continue;
      const rank = (worth(next, o.edgeKite) - before) / moves.length;
      if (!best || rank < best.rank) best = { steps, state: next, rank };
    }
    if (!best) {
      last = -1;
      continue;
    }
    out.push(...best.steps);
    state = best.state;
    last = best.steps[best.steps.length - 1].move.face;
  }

  const end = out.length + o.phraseTurns;
  for (let tries = 0; out.length < end && tries < 50; tries++) {
    turn(all, PLAIN);
    const face = turn(all, ODD);
    if (face < 0) continue;
    const g = turn(near[face], PLAIN);
    turn(near[face].filter((f) => f !== g), PLAIN);
  }

  const walk = jumbleWalk<SunState, Move, number>(
    state,
    {
      clone: (s) => s.clone(),
      apply: (s, m) => void s.apply(m),
      free: (s) => s.freeFaces(),
      moves: (_, face) => ANY.map((k) => ({ face, k })),
      labels: blockLabels,
    },
    rand,
    { moves: 20, minMoves: 12, minFree: o.minFreeFaces },
    last,
  );
  for (const move of walk.moves) out.push({ move, moving: state.apply(move)! });
  return out;
}
