import { EDGE_OF_FACE, HALVES, dirVec, faceAxis } from './geometry';
import { type Notated, coreMove, edgeMove } from './notation';
import { DiscreteState } from './state';

/**
 * Scrambling the real puzzle takes preparation: no core turn is possible while a half edge on one of the four
 * side faces lies across the axis. So a scramble is a list of rounds, each a prepare / turn / (optionally
 * free turn) sequence of ordinary moves:
 *
 *   1. turn every side bar that is out of line a quarter or half turn so it points along the axis,
 *   2. turn one half of the core (the half edges on that half trade faces),
 *   3. maybe turn a bar on one of the two end faces,
 *
 * and at the end the bars are turned back into the pyramid shape. Every move is listed and played.
 * (No published scramble algorithm exists for this puzzle; this is the method the video reviews describe.)
 */

export interface Scramble {
  readonly moves: readonly Notated[];
  readonly state: DiscreteState;
}

/** Fewest 45 degree steps (anticlockwise positive) taking direction `dir` of `face` to one pointing along `axis`. */
function alignSteps(face: number, dir: number, axis: number, rng: () => number): number {
  const options = [0, 1, -1, 2, -2].filter((s) => {
    const v = dirVec(face, (((dir + s) % 8) + 8) % 8);
    return Math.abs(v[axis]) === 1 && v[(axis + 1) % 3] === 0 && v[(axis + 2) % 3] === 0;
  });
  const best = Math.min(...options.map(Math.abs));
  const ties = options.filter((s) => Math.abs(s) === best);
  return ties[Math.floor(rng() * ties.length)];
}

function pick<T>(xs: readonly T[], rng: () => number): T {
  return xs[Math.floor(rng() * xs.length)];
}

export function generateScramble(rng: () => number, rounds = 9): Scramble {
  for (let attempt = 0; attempt < 20; attempt++) {
    const st = DiscreteState.solved();
    const moves: Notated[] = [];
    const play = (n: Notated) => {
      st.apply(n.move);
      moves.push(n);
    };
    // Axes in shuffled cycles, so each axis is turned about equally often and never twice in a row.
    const order: number[] = [];
    while (order.length < rounds) {
      const cycle = [0, 1, 2].sort(() => rng() - 0.5);
      if (order.length && cycle[0] === order[order.length - 1]) cycle.push(cycle.shift()!);
      order.push(...cycle);
    }
    for (const axis of order.slice(0, rounds)) {
      for (let face = 0; face < 6; face++) {
        if (faceAxis(face) === axis) continue;
        const on = st.onFace(face);
        const s = alignSteps(face, st.halves[on[0]].dir, axis, rng);
        if (s !== 0) play(edgeMove(EDGE_OF_FACE[face], -s));
      }
      const side = rng() < 0.5 ? 1 : -1;
      const face = [...Array(6).keys()].find((f) => faceAxis(f) === axis && (f & 1 ? -1 : 1) === side)!;
      play(coreMove(EDGE_OF_FACE[face], pick([1, -1, 2], rng)));
      // A free turn of a bar on an end face (it never blocks the next round).
      if (rng() < 0.6) {
        const f = pick([...Array(6).keys()].filter((x) => faceAxis(x) === axis), rng);
        play(edgeMove(EDGE_OF_FACE[f], pick([1, -1, 2, -2, 4], rng)));
      }
    }
    // Back to the pyramid: every bar to its tetrahedron edge, by the shortest turn.
    for (let face = 0; face < 6; face++) {
      const on = st.onFace(face);
      const d = st.halves[on[0]].dir;
      const home = HALVES.find((h) => h.home.face === face)!.home.dir;
      const diff = (((home - d) % 4) + 4) % 4; // anticlockwise steps mod a half turn
      if (diff === 0) continue;
      const s = diff === 1 ? 1 : diff === 3 ? -1 : pick([2, -2], rng);
      play(edgeMove(EDGE_OF_FACE[face], -s));
    }
    if (st.isPyramid() && !st.isSolved()) return { moves, state: st };
  }
  throw new Error('could not build a scramble');
}
