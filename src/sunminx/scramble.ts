/**
 * Scrambling the way a jumbling puzzle is scrambled by hand. Plain 72° and 144° turns never move the
 * deeper slivers off their face, so the scramble repeats a phrase: one ordinary turn, a 36° (or
 * 108°) turn of a face F, then turns of up to two neighbours of F, which now reach pieces they could
 * not before. A turn that would leave fewer than five faces free is not made. tools/sunminx/
 * mixing.gen.ts measures the result.
 */

import { mulberry32 } from '../puzzle/moves';
import { SCRAMBLE } from './config';
import { FACE_COUNT, NEIGHBOURS } from './geometry';
import { type Move, SunminxState } from './state';

export interface ScrambleStep {
  readonly move: Move;
  /** The pieces the turn carries (saves finding them again). */
  readonly moving: readonly number[];
}

const PLAIN = [2, -2, 4, -4];
const ODD = [1, -1, 3, -3];
const ALL = Array.from({ length: FACE_COUNT }, (_, f) => f);

export function scramble(seed: number, length: number = SCRAMBLE.moves): ScrambleStep[] {
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const state = SunminxState.solved();
  const out: ScrambleStep[] = [];
  let last = -1;

  /** Turn a random one of `faces` by one of `ks`; returns the face, or -1 if none will do. */
  const turn = (faces: readonly number[], ks: readonly number[]): number => {
    if (out.length >= length) return -1;
    let pool = faces.filter((f) => f !== last && state.canTurn(f));
    while (pool.length) {
      const move: Move = { face: pick(pool), k: pick(ks) };
      const next = state.clone();
      const moving = next.apply(move)!;
      if (next.freeFaces().length >= SCRAMBLE.minFreeFaces) {
        state.carry(move, moving);
        out.push({ move, moving });
        last = move.face;
        return move.face;
      }
      pool = pool.filter((f) => f !== move.face);
    }
    // nothing fits: allow the face just turned again
    last = -1;
    return -1;
  };

  while (out.length < length) {
    turn(ALL, PLAIN);
    const face = turn(ALL, ODD);
    if (face < 0) continue;
    let near: readonly number[] = NEIGHBOURS[face];
    for (let i = 0; i < 2; i++) {
      const g = turn(near, PLAIN);
      near = near.filter((f) => f !== g);
    }
  }
  return out;
}
