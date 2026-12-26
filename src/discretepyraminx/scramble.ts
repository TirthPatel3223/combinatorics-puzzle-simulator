import { layoutOf, linedUp, outOfShape, planLayout, planMoves, pyramid } from './bars';
import { EDGE_OF_FACE, faceAxis } from './geometry';
import { type Notated, coreMove, edgeMove } from './notation';
import { DiscreteState } from './state';

/**
 * Scrambling the real puzzle takes preparation: no core turn is possible while a half edge on one of the four
 * side faces lies across the axis, and a bar cannot turn through another bar's blade. So a scramble is a list of
 * rounds, each a prepare / turn / (optionally free turn) sequence of ordinary moves:
 *
 *   1. line the four side bars up along the axis, by the fewest bar turns that never run one blade into
 *      another (sometimes a bar on an end face has to step out of the way first),
 *   2. turn one half of the core (the half edges on that half trade faces),
 *   3. maybe turn a bar on one of the two end faces,
 *
 * and at the end bars are turned until at most one still lies along a pyramid edge. Every move is listed and played.
 * (No published scramble algorithm exists for this puzzle; this is the method the video reviews describe.)
 */

export interface Scramble {
  readonly moves: readonly Notated[];
  readonly state: DiscreteState;
}

function shuffle<T>(xs: readonly T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The moves that line the bars up for a core turn about `axis` from `st`, or null if they can't be. */
export function lineUpMoves(st: DiscreteState, axis: number, rng: () => number = Math.random): Notated[] | null {
  const layout = layoutOf(st);
  const plan = layout && planLayout(layout, linedUp(axis), rng);
  return plan ? planMoves(plan) : null;
}

/** The moves that turn every bar back onto its tetrahedron edge, or null. */
export function pyramidMoves(st: DiscreteState, rng: () => number = Math.random): Notated[] | null {
  const layout = layoutOf(st);
  const plan = layout && planLayout(layout, pyramid, rng);
  return plan ? planMoves(plan) : null;
}

export function generateScramble(rng: () => number, rounds = 9): Scramble {
  for (let attempt = 0; attempt < 20; attempt++) {
    const st = DiscreteState.solved();
    const moves: Notated[] = [];
    const play = (n: Notated): boolean => {
      if (!st.canMove(n.move)) return false;
      st.apply(n.move);
      moves.push(n);
      return true;
    };
    let lastAxis = -1;
    let ok = true;
    for (let r = 0; r < rounds && ok; r++) {
      ok = false;
      for (const axis of shuffle([0, 1, 2].filter((a) => a !== lastAxis), rng)) {
        const probe = st.clone();
        const prep = lineUpMoves(probe, axis, rng);
        if (!prep || !prep.every((n) => probe.canMove(n.move) && (probe.apply(n.move), true))) continue;
        const ends = [...Array(6).keys()].filter((f) => faceAxis(f) === axis);
        const turn = shuffle(ends, rng)
          .flatMap((f) => shuffle([1, -1, 2], rng).map((q) => coreMove(EDGE_OF_FACE[f], q)))
          .find((n) => probe.canMove(n.move));
        if (!turn) continue;
        for (const n of prep) play(n);
        play(turn);
        // A free turn of a bar on an end face, when one is possible.
        if (rng() < 0.6) {
          const f = ends[Math.floor(rng() * 2)];
          shuffle([1, -1, 2, -2, 4], rng)
            .map((s) => edgeMove(EDGE_OF_FACE[f], s))
            .some((n) => play(n));
        }
        lastAxis = axis;
        ok = true;
        break;
      }
    }
    if (!ok) continue;
    // End out of shape: bars turned off their tetrahedron edges.
    const layout = layoutOf(st);
    const plan = layout && planLayout(layout, outOfShape, rng);
    if (plan && planMoves(plan).every((n) => play(n))) return { moves, state: st };
  }
  throw new Error('could not build a scramble');
}
