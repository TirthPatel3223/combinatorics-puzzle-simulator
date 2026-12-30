import { mat3Vec } from '../../src/puzzle/vec';
import type { Model } from '../../src/remold/model';
import { State } from '../../src/remold/state';

/** The place each piece is at, in a position that has the shape of the solved puzzle; -1 where that is not so. */
export function placesOf(model: Model, state: State): number[] {
  return model.pieces.map((p, i) => {
    const c = mat3Vec(state.matrix(i), p.center);
    return model.pieces.findIndex((q) => Math.hypot(q.center[0] - c[0], q.center[1] - c[1], q.center[2] - c[2]) < 0.02);
  });
}

/** For each place, a number of the places that whole steps of the layers can take its piece to. */
export function groupsOf(model: Model): number[] {
  const group = model.pieces.map((_, i) => i);
  model.spec.grips.forEach((g, grip) => {
    if (g.odd) return;
    const s = State.solved(model);
    if (!s.apply({ grip, steps: 1 })) return;
    placesOf(model, s).forEach((to, i) => {
      const [a, b] = [group[i], group[to]];
      if (a !== b) group.forEach((x, k) => x === b && (group[k] = a));
    });
  });
  return group;
}
