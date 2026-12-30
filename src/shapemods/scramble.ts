/** Scrambles: the turns that line the solved shape's cuts up, then random turns the puzzle allows at that moment. */

import { type Vec3, axisAngleMat3, mat3Vec } from '../puzzle/vec';
import type { Model } from './model';
import { parseTurns } from './notation';
import { isSlice } from './squareParts';
import { EPS, State, type Turn, angleOf, reduce, stepsOf } from './state';
import { type Surf, gap, plane } from './surface';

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

/** The grips that turn half the puzzle over. */
export const slicesOf = ({ spec }: Model): number[] => spec.grips.flatMap((g, i) => (isSlice(g) ? [i] : []));

/**
 * The steps of a layer, of all its steps, after which none of its pieces lies across the slice; with several slices, across
 * all of them. `own` may name some of the pieces that turn with it.
 */
export function openSteps(state: State, grip: number, slices: readonly number[] = slicesOf(state.model), own: readonly number[] = state.members(grip) ?? []): number[] {
  const { model } = state;
  const g = model.spec.grips[grip];
  const n = stepsOf(g);
  const hulls = own.map((i) => model.pieces[i].hull.map((p) => mat3Vec(state.matrix(i), p)));
  /** Whether a piece reaches to both sides of the plane that is the slice once the layer has turned. */
  const across = (hull: readonly Vec3[], slice: Surf): boolean => {
    let isIn = false;
    let isOut = false;
    for (const p of hull) {
      const d = gap(slice, p);
      if (d > EPS) isIn = true;
      else if (d < -EPS) isOut = true;
      if (isIn && isOut) return true;
    }
    return false;
  };
  return Array.from({ length: n }, (_, i) => i - Math.floor((n - 1) / 2)).filter((steps) => {
    // The slice turned back is the same as the layer turned on.
    const back = axisAngleMat3(g.axis, -angleOf(g, steps));
    return slices.some((s) => {
      const cut = model.spec.grips[s].region[0][0] as Extract<Surf, { kind: 'plane' }>;
      const turned = plane(mat3Vec(back, cut.n), cut.d);
      return !hulls.some((h) => across(h, turned));
    });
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
    const slices = slicesOf(model);
    const layers = spec.grips.flatMap((g, i) => (g.odd || slices.includes(i) ? [] : [i]));
    const ring = spec.circle ? layers.filter((i) => spec.grips[i].name === spec.grips[i].name.toUpperCase()) : layers;
    let before = -1;
    for (let i = 0; i < spec.scramble; i++) {
      const slice = pick(slices);
      /** Every layer with the steps that open this slice; a loose circle turns with its layer and then on by itself. */
      const open = ring.map((g) => {
        if (!spec.circle) return { g, steps: openSteps(state, g, [slice]) };
        const c = model.gripNamed(spec.grips[g].name.toLowerCase());
        const inner = state.members(c)!;
        const outer = state.members(g)!.filter((id) => !inner.includes(id));
        return { g, steps: openSteps(state, g, [slice], outer), c, all: openSteps(state, g, [slice], inner) };
      });
      let turns: Turn[];
      const still = open.every(({ steps, all }) => steps.length * (all?.length ?? 1) === 1);
      do {
        turns = open.flatMap(({ g, steps, c, all }) => {
          const by = pick(steps);
          return [{ grip: g, steps: by }, ...(c === undefined ? [] : [{ grip: c, steps: reduce(spec.grips[c], pick(all!) - by) }])].filter((t) => t.steps);
        });
        // The same slice twice in a row does nothing.
      } while (!turns.length && slice === before && !still);
      turns.forEach(play);
      play({ grip: slice, steps: 1 });
      before = slice;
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
