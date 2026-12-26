import { FLUSH_ALGORITHMS, KEEP_ALGORITHMS, SHIFT_ALGORITHMS } from './algorithms';
import { CORNERS, LAYERS, LAYER_TURNS, isLayerTurn } from './geometry';
import { type AppliedTurn, type Notated, turnFor } from './notation';
import type { DreidelModel } from './pieces';
import { DreidelState } from './state';
import { VARIANT_COUNT, algVariant } from './variants';

/**
 * A scramble is a real move sequence from solved, played move by move, built the way the Curvy
 * Copter Plus is scrambled: by algorithms, in four phases.
 *
 *   1. a plain 3x3 scramble of face and slice turns;
 *   2. rounds of a shape-keeping algorithm in a random one of its 48 orientations, each followed by a
 *      few face turns: the algorithms move pieces between the corner units, which 3x3 turns cannot;
 *   3. many rounds of the shape-shifting algorithms, in orientations that leave the puzzle out of shape.
 *      These are what break the pieces of a unit apart: two cells of one unit are only separated by a
 *      60 degree turn of that unit followed by a layer turn through it. Measured by bonds (pairs of
 *      neighbours still in the same pose, tests/dreidel/bonds.test.ts): plain turns plus 120 degree
 *      corner turns keep ~90 of the 378 solved bonds, this keeps ~16, a 500-move random walk ~8;
 *   4. free shape-shifting: random 60 or 180 degree corner turns with face turns between them.
 *
 * The algorithms were found by search on the engine (tools/dreidel/search.gen.ts).
 * Every move is legal by construction (no turn of this puzzle is ever blocked).
 */

export interface ScrambleOptions {
  readonly plainTurns: number;
  readonly keepRounds: number;
  /** Phase 2b: rounds of the flush algorithms, which break the units apart and stay cube-shaped. */
  readonly flushRounds: number;
  readonly shiftRounds: number;
  readonly freeMoves: number;
  /** Only shape-shifting algorithms moving at least this many pieces are used (bigger ones break more bonds). */
  readonly minShiftMoved?: number;
}

export const DEFAULT_SCRAMBLE: ScrambleOptions = { plainTurns: 12, keepRounds: 3, flushRounds: 4, shiftRounds: 13, freeMoves: 8, minShiftMoved: 15 };

export interface Scramble {
  readonly turns: readonly AppliedTurn[];
  readonly text: string;
  /** The algorithm groups and plain stretches, in order, for display. */
  readonly groups: readonly string[];
}

type Rnd = () => number;
const pick = <T>(rnd: Rnd, xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const axisOfTurn = (t: string): string => (isLayerTurn(t) ? `layer${LAYERS[t].coord}` : t);

export function generateScramble(model: DreidelModel, rnd: Rnd, opts: ScrambleOptions = DEFAULT_SCRAMBLE): Scramble {
  const st = DreidelState.solved(model);
  const turns: AppliedTurn[] = [];
  const groups: string[] = [];
  let lastAxis = '';
  let run = 0;
  let lastCorner = '';

  const play = (seq: readonly Notated[]): AppliedTurn[] => {
    const done: AppliedTurn[] = [];
    for (const n of seq) {
      const t = turnFor(n.turn, n.dir, n.degrees);
      st.apply(t);
      done.push(t);
      const key = axisOfTurn(n.turn);
      run = key === lastAxis ? run + 1 : 1;
      lastAxis = key;
      if (!isLayerTurn(n.turn)) lastCorner = n.turn;
    }
    turns.push(...done);
    return done;
  };

  const plain = (count: number): Notated[] => {
    const seq: Notated[] = [];
    let axis = lastAxis;
    let r = run;
    let last = '';
    for (let k = 0; k < count; k++) {
      for (let guard = 0; guard < 30; guard++) {
        const turn = pick(rnd, LAYER_TURNS);
        const key = axisOfTurn(turn);
        if (turn === last || (key === axis && r >= 2)) continue;
        seq.push({ turn, dir: rnd() < 0.5 ? 1 : -1, degrees: rnd() < 0.2 ? 180 : 90 });
        r = key === axis ? r + 1 : 1;
        axis = key;
        last = turn;
        break;
      }
    }
    return seq;
  };

  const group = (seq: readonly Notated[], wrap: boolean) => {
    const done = play(seq);
    const text = done.map((t) => t.label).join(' ');
    groups.push(wrap ? `(${text})` : text);
  };

  /** An algorithm in a random orientation; `accept` can ask for another orientation. */
  const algorithm = (alg: readonly Notated[], accept?: (variant: readonly Notated[]) => boolean) => {
    const order = Array.from({ length: VARIANT_COUNT }, (_, i) => i);
    for (let k = order.length - 1; k > 0; k--) {
      const j = Math.floor(rnd() * (k + 1));
      [order[k], order[j]] = [order[j], order[k]];
    }
    for (const v of order) {
      const seq = algVariant(alg, v);
      if (accept && !accept(seq)) continue;
      group(seq, true);
      return true;
    }
    return false;
  };

  const shuffled = <T>(xs: readonly T[]): T[] => {
    const a = [...xs];
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(rnd() * (k + 1));
      [a[k], a[j]] = [a[j], a[k]];
    }
    return a;
  };
  const keepOrder = shuffled(KEEP_ALGORITHMS);
  const flushOrder = shuffled(FLUSH_ALGORITHMS);
  const shiftOrder = shuffled(SHIFT_ALGORITHMS.filter((e) => e.alg.moved >= (opts.minShiftMoved ?? 0)));

  // 1. a plain 3x3 scramble
  group(plain(opts.plainTurns), false);

  // 2. shape-keeping algorithms, each followed by a few face turns
  for (let k = 0; k < opts.keepRounds; k++) {
    algorithm(keepOrder[k % keepOrder.length].turns);
    group(plain(2 + Math.floor(rnd() * 2)), false);
  }

  // 2b. flush algorithms: 60 degree turns that come back cube-shaped, with the units broken apart
  for (let k = 0; k < opts.flushRounds; k++) {
    algorithm(flushOrder[k % flushOrder.length].turns);
    group(plain(1 + Math.floor(rnd() * 2)), false);
  }

  // 3. shape-shifting algorithms, in orientations that do not put the cube shape back
  for (let k = 0; k < opts.shiftRounds; k++) {
    algorithm(shiftOrder[k % shiftOrder.length].turns, (variant) => {
      const trial = st.clone();
      for (const n of variant) trial.apply(turnFor(n.turn, n.dir, n.degrees));
      return !trial.isCubeShape();
    });
    group(plain(1 + Math.floor(rnd() * 2)), false);
  }

  // 4. free shape-shifting: 60 or 180 degree corner turns between face turns
  const free: Notated[] = [];
  for (let k = 0; k < opts.freeMoves; k++) {
    if (k % 2 === 0) {
      let c = pick(rnd, CORNERS);
      while (c.turn === lastCorner) c = pick(rnd, CORNERS);
      free.push({ turn: c.turn, dir: rnd() < 0.5 ? 1 : -1, degrees: rnd() < 0.75 ? 60 : 180 });
    } else {
      free.push(...plain(1));
    }
  }
  group(free, false);
  // End out of shape: a few corner units must be turned by an odd multiple of 60 degrees.
  for (let guard = 0; guard < 6 && st.askew().length < 4 * 13; guard++) {
    const c = pick(rnd, CORNERS);
    group([{ turn: c.turn, dir: 1, degrees: 60 }], false);
  }

  return { turns, text: groups.join(' '), groups };
}
