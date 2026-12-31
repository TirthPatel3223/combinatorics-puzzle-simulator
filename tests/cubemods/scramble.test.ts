import { describe, expect, it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { modelOf } from '../../src/cubemods/model';
import { parseSequence, resolveMove } from '../../src/cubemods/notation';
import { type PortableScramble, calmestSide, halvesOf, homeShare, hydrateScramble, intact, pairShares, scramblePortable } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State, invertTurn } from '../../src/cubemods/state';
import { type Vec3, length, mat3Vec, sub } from '../../src/puzzle/vec';
import { readyScrambles } from '../ready';
import { lazy } from '../lazy';

const mean = (a: readonly number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe.each(CUBEMODS.map((p) => [p.id] as const))('scrambles of %s', (id) => {
  const setup = lazy(() => {
    const model = modelOf(specOf(id));
    const seeds = model.spec.jumbles ? [1, 2, 3, 4, 5, 6] : Array.from({ length: id === 'limcube-mixup-skewb-prism' ? 10 : 20 }, (_, i) => i + 1);
    // Where finding one takes long, one new one and some of those that the page plays first. What jumbles has to be broken up well in every single one: all new.
    const ready = model.spec.jumbles ? null : readyScrambles<PortableScramble>(id, seeds.length - 1);
    const made = new Map<number, PortableScramble>();
    const list = seeds.map((seed, i) => () => {
      if (i && ready?.[i - 1]) return ready[i - 1];
      if (!made.has(seed)) made.set(seed, scramblePortable(model, seed));
      return made.get(seed)!;
    });
    return { model, list };
  });

  it('are real turns, listed by name, that undo back to solved, and mix every kind of piece', () => {
    const { model, list } = setup();
    const home: number[] = [];
    const together: number[] = [];
    const halves = halvesOf(model);
    const whole: number[] = [];
    for (const s of list.map((p) => hydrateScramble(model, p()))) {
      const st = State.solved(model);
      const listed = State.solved(model);
      s.turns.forEach((t, i) => {
        // The name alone gives the same turn.
        const [move] = parseSequence(model, t.name);
        expect(listed.apply(resolveMove(listed, move)!)).toBe(true);
        expect(st.apply(t)).toBe(true);
        if (i === s.mixed - 1) {
          if (!model.spec.shifts) expect(st.inShape()).toBe(true);
          home.push(homeShare(st));
          together.push(mean(pairShares(st).map((p) => p.share)));
          if (halves.length) whole.push(halves.filter(([a, b]) => st.orientation(a) === st.orientation(b)).length / halves.length);
        }
      });
      expect(model.pieces.map((_, i) => listed.orientation(i))).toEqual(model.pieces.map((_, i) => st.orientation(i)));
      expect(st.isSolved()).toBe(false);
      if (model.spec.jumbles) {
        expect(st.inShape()).toBe(false);
        expect(intact(st)).toBeLessThan(0.3);
        expect(calmestSide(st)).toBeGreaterThan(0.2);
        expect(st.free().length).toBeGreaterThan(1);
      }
      for (const t of [...s.turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
      expect(st.isSolved()).toBe(true);
    }
    // The corners of the four-corner cubes only twist, the edges of the Clover Cube only flip.
    expect(mean(home)).toBeLessThan(model.count === 10 ? 0.65 : 0.45);
    expect(mean(together)).toBeLessThan(0.3);
    // Of the prism's split pieces some always find each other again: a random walk leaves more than half of them whole.
    if (whole.length) expect(mean(whole)).toBeLessThan(id === 'limcube-mixup-skewb-prism' ? 0.32 : 0.2);
  });

  it('reach the page from the worker unchanged', () => {
    const { model, list } = setup();
    if (!model.spec.jumbles) return;
    const other = modelOf(specOf(id));
    const s = hydrateScramble(other, structuredClone(list[0]()));
    const st = State.solved(other);
    for (const t of s.turns) expect(st.apply(t)).toBe(true);
    expect(st.isSolved()).toBe(false);
  });
});

describe('algorithms of the Clover Cube', () => {
  it('end in shape with a few pieces moved, petals to places half turns never take them', () => {
    const model = modelOf(specOf('qiyi-clover-cube'));
    /** The six places half turns of the edges take each place to. */
    const reach = model.pieces.map((p) => {
      const place = (v: Vec3) => v.map((x) => (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3)).join();
      const all = new Map([[place(p.center), p.center]]);
      for (const c of all.values()) {
        for (const g of model.spec.grips.keys()) {
          const st = State.solved(model);
          const i = model.pieces.findIndex((q) => length(sub(q.center, c)) < 1e-3);
          st.apply(st.step(g, 1));
          const to = mat3Vec(st.matrix(i), c);
          if (!all.has(place(to))) all.set(place(to), to);
        }
      }
      return [...all.values()];
    });
    expect(reach.filter((_, i) => model.pieces[i].faces.length === 1).every((r) => r.length === 6)).toBe(true);
    let crossed = 0;
    for (const text of model.spec.algorithms!) {
      const st = State.solved(model);
      for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
      expect(st.inShape(), text).toBe(true);
      expect(st.isSolved(), text).toBe(false);
      model.pieces.forEach((p, i) => {
        const now = mat3Vec(st.matrix(i), p.center);
        if (!reach[i].some((c) => length(sub(c, now)) < 1e-3)) crossed++;
      });
    }
    expect(crossed).toBeGreaterThan(4);
  });
});
