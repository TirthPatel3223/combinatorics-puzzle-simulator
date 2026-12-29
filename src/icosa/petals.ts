/** Scrambles for parts that carry their own ring of cuts (Icosahedron Chaotic and 77): a turn often needs its neighbours lined up first. */

import type { Model } from './model';
import type { State, Turn, TurnDir } from './state';

const TAU = 2 * Math.PI;
const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)];

/** How many pieces lie across an axis' cut. */
function across(state: State, model: Model, axis: number): number {
  const [cut] = model.axes[axis].cuts;
  let n = 0;
  for (let i = 0; i < model.pieces.length; i++) if (state.relation(i).across[cut >> 5] & (1 << (cut & 31))) n++;
  return n;
}

/** Stops up to half a turn away, in both directions. */
const around = (state: State, axis: number) =>
  ([1, -1] as TurnDir[]).flatMap((dir) => state.stops(axis, dir).filter((s) => s.angle <= Math.PI + 1e-6).map((s) => ({ turn: s.turn, dir })));

/**
 * One axis after another, of each kind in turn. Those round it that block it are first turned to where they do not. Then it goes
 * to a stop at random, mostly one that the puzzle's own symmetry does not have, if there is any.
 */
export function petalTurns(state: State, rng: () => number, play: (turn: Turn, dir?: TurnDir) => void): void {
  const { model } = state;
  const kinds = model.spec.families.map((_, f) => model.axes.flatMap((x, i) => (x.family === f ? [i] : [])));
  let last = -1;
  const turn = (axis: number) => {
    const all = around(state, axis);
    const step = TAU / model.spec.families[model.axes[axis].family].order;
    const odd = all.filter(({ turn: t }) => Math.abs(t.angle / step - Math.round(t.angle / step)) > 1e-3);
    if (!all.length) return false;
    const { turn: t, dir } = pick(odd.length && rng() < 0.85 ? odd : all, rng);
    play(t, dir);
    return true;
  };
  /** Turns those round an axis to where they do not block it; one that is blocked itself is freed first, by its own neighbours. */
  const clear = (axis: number, deep: number, not: number): void => {
    const near = model.neighbours[axis][0];
    const beside = model.axes.flatMap((x, i) => (i !== axis && i !== not && near[x.cuts[0] >> 5] & (1 << (x.cuts[0] & 31)) ? [i] : []));
    for (const b of beside) {
      if (state.canTurn(axis)) return;
      const now = across(state, model, axis);
      const less = (turn: Turn) => {
        const t = state.clone();
        t.apply(turn, false);
        return across(t, model, axis) < now;
      };
      if (deep && !state.canTurn(b)) clear(b, deep - 1, axis);
      const better = around(state, b).filter((s) => less(s.turn));
      if (better.length) {
        const { turn: t, dir } = pick(better, rng);
        play(t, dir);
      }
    }
  };
  for (let k = 0; k < model.spec.scramble.mix; k++) {
    const axis = pick(kinds[k % kinds.length].filter((i) => i !== last), rng);
    clear(axis, 1, -1);
    if (turn(axis)) last = axis;
  }
}
