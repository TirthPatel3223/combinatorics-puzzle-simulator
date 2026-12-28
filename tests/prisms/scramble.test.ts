import { describe, expect, it } from 'vitest';
import { PRISMS } from '../../src/prisms/ids';
import { Model } from '../../src/prisms/model';
import { parseSequence, resolveMove } from '../../src/prisms/notation';
import { calmestSide, halvesOf, homeShare, hydrateScramble, intact, pairShares, scramble, scramblePortable, seededRng } from '../../src/prisms/scramble';
import { specOf } from '../../src/prisms/specs';
import { State, invertTurn } from '../../src/prisms/state';

const mean = (a: readonly number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe.each(PRISMS.map((p) => [p.id] as const))('scrambles of %s', (id) => {
  const model = new Model(specOf(id));
  const seeds = model.spec.jumbles ? [1, 2, 3, 4, 5, 6] : Array.from({ length: 30 }, (_, i) => i + 1);

  it('are real turns, listed by name, that undo back to solved, and mix every kind of piece', () => {
    const home: number[] = [];
    const together: number[] = [];
    const halves = halvesOf(model);
    const whole: number[] = [];
    for (const seed of seeds) {
      const s = scramble(model, seededRng(seed));
      const st = State.solved(model);
      const listed = State.solved(model);
      s.turns.forEach((t, i) => {
        // The name alone gives the same turn.
        const [move] = parseSequence(model, t.name);
        expect(listed.apply(resolveMove(listed, move)!)).toBe(true);
        expect(st.apply(t)).toBe(true);
        if (i === s.mixed - 1) {
          expect(st.inShape()).toBe(true);
          home.push(homeShare(st));
          together.push(mean(pairShares(st).map((p) => p.share)));
          if (halves.length) whole.push(halves.filter(([a, b]) => st.orientation(a) === st.orientation(b)).length / halves.length);
        }
      });
      expect(model.pieces.map((_, i) => listed.orientation(i))).toEqual(model.pieces.map((_, i) => st.orientation(i)));
      expect(st.isSolved()).toBe(false);
      if (model.spec.jumbles) {
        expect(st.inShape()).toBe(false);
        expect(intact(st)).toBeLessThan(id === 'rhomdo-plus' ? 0.08 : 0.4);
        expect(calmestSide(st)).toBeGreaterThan(0.2);
        expect(st.free().length).toBeGreaterThan(1);
      }
      if (model.spec.shifts) {
        // Two sides end halfway, and nothing but them can turn.
        expect(st.inShape()).toBe(false);
        expect(s.turns.length - s.mixed).toBe(2);
        expect(st.free()).toHaveLength(2);
      }
      for (const t of [...s.turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
      expect(st.isSolved()).toBe(true);
    }
    expect(mean(home)).toBeLessThan(0.45);
    expect(mean(together)).toBeLessThan(0.3);
    if (whole.length) expect(mean(whole)).toBeLessThan(0.2);
  });

  it('reach the page from the worker unchanged', () => {
    if (!model.spec.jumbles) return;
    const other = new Model(specOf(id));
    const s = hydrateScramble(other, structuredClone(scramblePortable(model, 11)));
    const st = State.solved(other);
    for (const t of s.turns) expect(st.apply(t)).toBe(true);
    expect(st.isSolved()).toBe(false);
  });
});

describe.each([['jumble-prism-1'], ['rhomdo-plus']] as const)('algorithms of %s', (id) => {
  it('end in shape with only some pieces moved', () => {
    const model = new Model(specOf(id));
    for (const text of model.spec.algorithms!) {
      const st = State.solved(model);
      for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
      expect(st.inShape(), text).toBe(true);
      expect(st.isSolved(), text).toBe(false);
    }
  });
});
