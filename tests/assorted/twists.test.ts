import { describe, expect, it } from 'vitest';
import { TWISTED } from '../../src/assorted/families/twists';
import type { AssortedId } from '../../src/assorted/ids';
import { State } from '../../src/assorted/state';
import { dot } from '../../src/puzzle/vec';
import { modelOf } from './checks';

describe.each((Object.keys(TWISTED) as AssortedId[]).map((id) => [id] as const))('%s', (id) => {
  it('turns the nine pieces of a side, or the eight between two sides', () => {
    const model = modelOf(id);
    const solved = State.solved(model);
    const middle = model.spec.grips.map((_, g) => solved.members(g));
    model.spec.grips.forEach(({ name, axis }, g) => {
      const slice = 'MES'.includes(name);
      expect(middle[g], name).toHaveLength(slice ? 8 : 9);
      if (slice) return;
      // They are the ones furthest out on its axis.
      const out = model.pieces.map((p, i) => [dot(p.center, axis), i] as const).sort((a, b) => b[0] - a[0]).slice(0, 9).map(([, i]) => i);
      expect([...middle[g]].sort((a, b) => a - b), name).toEqual(out.sort((a, b) => a - b));
    });
  });

  it('comes back after six times R U R\' U\', as every 3x3x3 does', () => {
    const model = modelOf(id);
    const st = State.solved(model);
    const at = (name: string) => model.spec.grips.findIndex((g) => g.name === name);
    for (let i = 0; i < 6; i++) {
      for (const [name, k] of [['R', 1], ['U', 1], ['R', -1], ['U', -1]] as const) expect(st.apply(st.step(at(name), k))).toBe(true);
      expect(st.isSolved()).toBe(i === 5);
    }
  });
});
