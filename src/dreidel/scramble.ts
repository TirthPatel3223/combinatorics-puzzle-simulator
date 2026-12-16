import { LAYERS, LAYER_TURNS, CORNERS, isLayerTurn } from './geometry';
import { type AppliedTurn, turnFor } from './notation';
import type { DreidelModel } from './pieces';
import { DreidelState } from './state';

/**
 * A scramble is a real move sequence from solved, played move by move.
 *
 * Every turn of this puzzle is always possible, so a random walk would do, but it mixes poorly if it
 * only ever twists corners by 60 degrees (the pieces then sit in a few turned units). Owners
 * scramble it the way the PuzzleMad review describes: first face, slice and 120 degree corner turns,
 * which keep the cube shape but carry the edge pieces away; then 60 degree corner turns with
 * face turns between them, which pull the pieces out of the cube.
 */

export interface Scramble {
  readonly turns: readonly AppliedTurn[];
  readonly text: string;
}

export const SCRAMBLE_SHAPE_KEEPING = 20;
export const SCRAMBLE_SHAPE_SHIFTING = 12;

type Rnd = () => number;

const pick = <T>(rnd: Rnd, xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];

const axisOfTurn = (t: string): string => (isLayerTurn(t) ? `layer${LAYERS[t].coord}` : t);

export function generateScramble(
  model: DreidelModel,
  rnd: Rnd,
  keeping = SCRAMBLE_SHAPE_KEEPING,
  shifting = SCRAMBLE_SHAPE_SHIFTING,
): Scramble {
  const st = DreidelState.solved(model);
  const turns: AppliedTurn[] = [];
  let last = '';
  let run = 0;
  const lastCorner: string[] = [];

  const play = (turn: string, dir: 1 | -1, degrees: number) => {
    const t = turnFor(turn, dir, degrees);
    st.apply(t);
    turns.push(t);
    const key = axisOfTurn(turn);
    run = key === last ? run + 1 : 1;
    last = key;
    if (!isLayerTurn(turn)) lastCorner.push(turn);
  };

  const layerMove = () => {
    for (let guard = 0; guard < 20; guard++) {
      const turn = pick(rnd, LAYER_TURNS);
      const key = axisOfTurn(turn);
      if (key === last && run >= 2) continue;
      if (turns.length && turns[turns.length - 1].turn === turn) continue;
      const r = rnd();
      play(turn, rnd() < 0.5 ? 1 : -1, r < 0.2 ? 180 : 90);
      return;
    }
  };

  const cornerMove = (degrees: readonly number[]) => {
    for (let guard = 0; guard < 20; guard++) {
      const c = pick(rnd, CORNERS);
      if (lastCorner.length && lastCorner[lastCorner.length - 1] === c.turn) continue;
      play(c.turn, rnd() < 0.5 ? 1 : -1, pick(rnd, degrees));
      return;
    }
  };

  for (let k = 0; k < keeping; k++) {
    if (rnd() < 0.35) cornerMove([120]);
    else layerMove();
  }
  for (let k = 0; k < shifting; k++) {
    if (rnd() < 0.55) cornerMove([60, 60, 180]);
    else layerMove();
  }
  // End out of shape: make sure several corner units are turned by an odd multiple of 60 degrees.
  for (let guard = 0; guard < 6 && st.askew().length < 4 * 13; guard++) cornerMove([60]);

  return { turns, text: turns.map((t) => t.label).join(' ') };
}
