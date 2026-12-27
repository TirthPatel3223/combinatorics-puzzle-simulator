import { cycleOf } from '../../src/assorted/spec';
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { kindsOf, seededRng, stillest } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { length, mat3Transpose, mat3Vec, sub } from '../../src/puzzle/vec';
import { modelOf } from './checks';

/** The names of the layers that can turn after `text`. */
const freeAfter = (id: AssortedId, text: string) => {
  const model = modelOf(id);
  const st = State.solved(model);
  for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
  return st.free().map((g) => model.spec.grips[g].name);
};
const stopsOf = (id: AssortedId, grip: string) => {
  const model = modelOf(id);
  return State.solved(model).stops(model.spec.grips.findIndex((g) => g.name === grip), 1).map((s) => +((s.angle * 180) / Math.PI).toFixed(2));
};

describe('what makes each family its own', () => {
  it('never lets the green side of Mars turn, nor the two uncut sides of Saturn and Uranus', () => {
    for (const [id, stuck] of [['dayan-bermuda-cube-mars', 'F'], ['dayan-bermuda-cube-saturn', 'UB'], ['dayan-bermuda-cube-uranus', 'FR']] as const) {
      const model = modelOf(id);
      const rng = seededRng(3);
      const st = State.solved(model);
      const seen = new Set<string>();
      for (let k = 0; k < 3000; k++) {
        const free = st.free();
        free.forEach((g) => seen.add(model.spec.grips[g].name));
        const g = free[Math.floor(rng() * free.length)];
        st.apply(st.step(g, 1 + Math.floor(rng() * (cycleOf(model.spec.grips[g]) - 1))), false);
      }
      expect([...'UDFBRL'].filter((n) => !seen.has(n)).join('')).toBe(stuck);
    }
  });

  it('holds the sides of the Dreidel V2 until all four tips of one have turned', () => {
    expect(freeAfter('fangshi-limcube-3x3-dreidel-v2', '').every((n) => n.length === 3)).toBe(true);
    expect(freeAfter('fangshi-limcube-3x3-dreidel-v2', 'UFR UFL UBL')).not.toContain('U');
    expect(freeAfter('fangshi-limcube-3x3-dreidel-v2', 'UFR UFL UBL UBR')).toContain('U');
  });

  it('opens the Hex Prism with a turn of one half against the other', () => {
    expect(freeAfter('fangshi-kaleidoscope-hex-prism', '')).toEqual(['U', 'D']);
    expect(freeAfter('fangshi-kaleidoscope-hex-prism', 'U').filter((n) => 'FBRL'.includes(n[0])).length).toBeGreaterThan(5);
  });

  it('stops the caps of the Puzzle Ball at arccos 1/3 and its supplement, the pentagons at uneven steps', () => {
    expect(stopsOf('dayan-12-axis-puzzle-ball', 'UF')).toEqual([70.53, 109.47, 180, 250.53, 289.47]);
    expect(stopsOf('dayan-16-axis-hexadecagon', 'UFR')).toEqual([67.11, 146.44, 213.56, 292.89]);
  });
});

describe('algorithms of the jumbling puzzles', () => {
  it.each([['dayan-12-axis-hexadecagon'], ['dayan-16-axis-hexadecagon'], ['dayan-30-axis-hexadecagon'], ['dayan-30-axis-wheels-of-wisdom'], ['dayan-12-axis-puzzle-ball']] as const)('on %s bring every kind of piece they move to all places of its kind', (id) => {
    const model = modelOf(id);
    const c = model.pieces.map((p) => p.center);
    const at = (v: readonly [number, number, number]) => c.findIndex((q) => length(sub(q, v)) < 1e-3);
    const root = c.map((_, i) => i);
    const find = (i: number): number => (root[i] === i ? i : find(root[i]));
    for (const text of model.spec.algorithms!) {
      const st = State.solved(model);
      for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
      expect(st.inShape(), text).toBe(true);
      expect(st.isSolved(), text).toBe(false);
      const back = mat3Transpose(model.table.get(stillest(st)));
      c.forEach((q, i) => {
        const to = at(mat3Vec(back, mat3Vec(st.matrix(i), q)));
        if (to !== i) for (const g of model.spec.group) root[find(at(mat3Vec(g, c[i])))] = find(at(mat3Vec(g, c[to])));
      });
    }
    const kinds = kindsOf(model);
    const stay = [...new Set(kinds)].filter((k) => {
      const places = new Set(kinds.flatMap((x, i) => (x === k ? [find(i)] : [])));
      const n = kinds.filter((x) => x === k).length;
      expect([1, n]).toContain(places.size);
      return places.size === n && n > 1;
    });
    // What stays are the middles of the two kinds of layers.
    expect(stay.length).toBeLessThan(3);
  });
});
