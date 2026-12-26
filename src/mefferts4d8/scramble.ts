/**
 * Random-position scrambles, played from solved.
 *
 * The turning pieces carry no colours, so a position is where the eight tips are and how each is twisted: with one
 * corner held still, 7! arrangements times 3^8 twists, three of which are the same puzzle held another way, 11,022,480
 * in all. A scramble picks one of the 5,040 arrangements at random, reaches it in exactly 11 turns of U, R and F, and
 * then twists every tip at random (none, one third or two). So every position is equally likely, but for the few that keep more than MAX_PAIRS pairs of neighbours, which are drawn again.
 */

import { CORNERS, FACES, type Move, invertMove } from './geometry';
import { State } from './state';

export type Rng = () => number;

export const LAYER_TURNS = 11;
/** At most this many of the 12 pairs of neighbouring tips may still belong together. */
export const MAX_PAIRS = 1;

/** U, R and F never move the corner dbl, so arrangements are counted once and not in every way of holding them. */
const TURNS: readonly Move[] = ['U', 'R', 'F'].flatMap((name) =>
  ([1, 2, -1] as const).map((k) => ({ tip: false, i: FACES.findIndex((f) => f.name === name), k })),
);

interface Tables {
  /** next[p][t]: the arrangement turn t makes of arrangement p. Arrangement 0 is solved. */
  readonly next: readonly (readonly number[])[];
  /** Fewest turns from solved. */
  readonly depth: readonly number[];
}
let built: Tables | null = null;

/** All 5,040 arrangements, found from solved outwards (a few milliseconds). */
export function tables(): Tables {
  if (built) return built;
  const perms = TURNS.map((t) => {
    const s = State.solved();
    s.apply(t);
    return CORNERS.map((_, c) => s.slot(c));
  });
  const list = [CORNERS.map((_, c) => c)];
  const index = new Map([[list[0].join(''), 0]]);
  const depth = [0];
  const next: number[][] = [];
  for (let p = 0; p < list.length; p++) {
    next.push(
      perms.map((perm) => {
        const q = list[p].map((c) => perm[c]);
        const key = q.join('');
        let i = index.get(key);
        if (i === undefined) {
          index.set(key, (i = list.push(q) - 1));
          depth.push(depth[p] + 1);
        }
        return i;
      }),
    );
  }
  return (built = { next, depth });
}

/** Exactly `length` turns that solve arrangement `from`, never the same face twice running; the order tried is random. */
function solveExactly(from: number, length: number, rng: Rng): Move[] | null {
  const { next, depth } = tables();
  const path: number[] = [];
  const search = (p: number, left: number, last: number): boolean => {
    if (left === 0) return p === 0;
    const order = TURNS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const t of order) {
      const face = Math.floor(t / 3);
      if (face === last || depth[next[p][t]] > left - 1) continue;
      path.push(t);
      if (search(next[p][t], left - 1, face)) return true;
      path.pop();
    }
    return false;
  };
  return search(from, length, -1) ? path.map((t) => TURNS[t]) : null;
}

export function scrambleMoves(rng: Rng = Math.random): Move[] {
  for (;;) {
    const solution = solveExactly(Math.floor(rng() * tables().depth.length), LAYER_TURNS, rng);
    if (!solution) continue;
    // The turns that solve an arrangement, undone, lead to it.
    const moves = solution.reverse().map(invertMove);
    for (let i = 0; i < 8; i++) {
      const twist = Math.floor(rng() * 3);
      if (twist) moves.push({ tip: true, i, k: twist === 1 ? 1 : -1 });
    }
    const state = State.solved();
    for (const m of moves) state.apply(m);
    if (state.pairsTogether() <= MAX_PAIRS) return moves;
  }
}
