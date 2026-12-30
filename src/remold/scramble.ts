/**
 * Scrambles: first the turns that undo the ones in the solved shape, then random turns, as the World Cube Association
 * scrambles such puzzles: never the same layer twice in a row, and tips last, each at most once. Puzzles that would lock up or
 * not mix this way have a recipe (recipes.ts).
 */

import { Model } from './model';
import { parseTurns } from './notation';
import { cook } from './recipes';
import { State, type Turn, stepsOf } from './state';

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The layers that hold a corner's tip alone. */
export const TIPS = 'Tips';

const twins = new WeakMap<Model, Model>();
/** The regular puzzle with the same mechanism; its layers have the same numbers. */
export function twinOf(model: Model): Model {
  let twin = twins.get(model);
  if (!twin) twins.set(model, (twin = new Model(model.spec.twin!())));
  return twin;
}
const onTwin = (model: Model, rng: Rng): Turn[] => cook(twinOf(model), twinOf(model).spec.recipe!, rng);

export function scramble(model: Model, rng: Rng = Math.random): Turn[] {
  const { spec } = model;
  if (spec.twin) return [...spec.lead.flatMap((name) => parseTurns(model, name)), ...onTwin(model, rng)];
  if (spec.recipe) return cook(model, spec.recipe, rng);
  const state = State.solved(model);
  const out: Turn[] = [];
  const play = (t: Turn) => {
    if (!state.apply(t)) throw new Error('A scramble turn was blocked');
    out.push(t);
  };
  for (const name of spec.lead) parseTurns(model, name).forEach(play);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
  /** A turn by any amount but none. */
  const amount = (grip: number): number => {
    const n = stepsOf(spec.grips[grip]);
    const k = 1 + Math.floor(rng() * (n - 1));
    return 2 * k > n ? k - n : k;
  };
  const main = spec.grips.flatMap((g, i) => (g.odd || g.group === TIPS ? [] : [i]));
  /** Turns about one line commute, so only a turn about another starts a new stretch. */
  const along = (a: number, b: number) => {
    const [p, q] = [spec.grips[a].axis, spec.grips[b].axis];
    return Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) > 0.9999;
  };
  let stretch: number[] = [];
  for (let guard = 0, n = 0; n < spec.scramble && guard < 50 * spec.scramble; guard++) {
    const grip = pick(main);
    const turned = stretch.length > 0 && along(grip, stretch[0]);
    if (turned && stretch.includes(grip)) continue;
    // On puzzles cut through the middle the two halves of a line are the same turn, up to a turn of the whole puzzle.
    if (turned && spec.halves) continue;
    if (!state.canTurn(grip)) continue;
    play({ grip, steps: amount(grip) });
    stretch = turned ? [...stretch, grip] : [grip];
    n++;
  }
  spec.grips.forEach((g, grip) => {
    if (g.group !== TIPS) return;
    const k = Math.floor(rng() * stepsOf(g));
    if (k) play({ grip, steps: k === 2 ? -1 : k });
  });
  return out;
}
