/** Scrambles: the turns that line the solved shape's cuts up, then random turns the puzzle allows at that moment. */

import type { Model } from './model';
import { parseTurns } from './notation';
import { State, type Turn, reduce, stepsOf } from './state';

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

/** The steps of an outer layer, of all its steps, after which none of its own pieces lies across the slice. */
export function openSteps(state: State, grip: number): number[] {
  const { model } = state;
  const slice = model.gripNamed('/');
  const n = stepsOf(model.spec.grips[grip]);
  const own = new Set(state.members(grip));
  return Array.from({ length: n }, (_, i) => i - Math.floor((n - 1) / 2)).filter((steps) => {
    const next = state.clone();
    if (steps) next.apply({ grip, steps });
    return !next.blockers(slice).some((i) => own.has(i));
  });
}

/** How far to turn an outer layer to the next place where it leaves the slice free; one step if there is no such place. */
export function nextCut(state: State, grip: number, anticlockwise: boolean): number {
  const n = stepsOf(state.model.spec.grips[grip]);
  const way = anticlockwise ? -1 : 1;
  const stops = openSteps(state, grip).map((k) => (((k * way - 1) % n) + n) % n + 1);
  return way * (stops.length ? Math.min(...stops) : 1);
}

export function scramble(model: Model, rng: Rng = Math.random): Turn[] {
  const { spec } = model;
  const state = State.solved(model);
  const out: Turn[] = [];
  const play = (t: Turn) => {
    if (!state.apply(t)) throw new Error('A scramble turn was blocked');
    out.push(t);
  };
  for (const name of spec.lead) parseTurns(model, name).forEach(play);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];

  if (spec.mix) {
    // The layers and their circles turn about the same axis, so their order does not matter.
    for (const s of spec.mix(rng)) {
      for (const [name, by] of [['U', s.x * (spec.unit ?? 1)], ['D', s.y * (spec.unit ?? 1)], ['u', s.u ?? 0], ['d', s.d ?? 0]] as const) {
        const grip = model.gripNamed(name);
        const steps = grip < 0 ? 0 : reduce(spec.grips[grip], by);
        if (steps) play({ grip, steps });
      }
      if (s.slice) play({ grip: model.gripNamed('/'), steps: 1 });
    }
    return out;
  }

  if (spec.square) {
    const [up, down, slice] = ['U', 'D', '/'].map((n) => model.gripNamed(n));
    for (let i = 0; i < spec.scramble; i++) {
      const [a, b] = [openSteps(state, up), openSteps(state, down)];
      let [x, y] = [0, 0];
      // The slice twice in a row does nothing.
      do [x, y] = [pick(a), pick(b)];
      while (x === 0 && y === 0 && a.length * b.length > 1);
      if (x) play({ grip: up, steps: x });
      if (y) play({ grip: down, steps: y });
      play({ grip: slice, steps: 1 });
    }
    return out;
  }

  let last = -1;
  for (let guard = 0; out.length < spec.scramble + spec.lead.length && guard < 1000; guard++) {
    const free = [...state.free()].filter((g) => g !== last && !spec.grips[g].odd);
    if (!free.length) break;
    const grip = pick(free);
    const n = stepsOf(spec.grips[grip]);
    const k = 1 + Math.floor(rng() * (n - 1));
    play({ grip, steps: 2 * k > n ? k - n : k });
    last = grip;
  }
  return out;
}
