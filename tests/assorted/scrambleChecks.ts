/** What every scramble must be; the test files share the puzzles out. */
import { describe, expect, it } from 'vitest';
import { ASSORTED, type AssortedId } from '../../src/assorted/ids';
import { modelOf } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { type PortableScramble, homeShare, hydrateScramble, intact, pairShares, scramblePortable } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State, invertTurn } from '../../src/assorted/state';
import { readyScrambles } from '../ready';
import { lazy } from '../lazy';

const mean = (a: readonly number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/**
 * Middles that never leave their places keep these a little fuller of pieces at home, as do corners that only turn on the spot; on
 * the Clover Octahedron one kind of piece leaves its place only once the shape is gone, in the walk. So do three edges of the Sloppy Cube. On the Stingray 26 of the 50
 * lie on the axes, and only the 24 petals travel.
 */
const HOME: Partial<Record<AssortedId, number>> = { 'lanlan-five-star': 0.7, 'witeden-rainbow-cube': 0.6, 'lanlan-honey-copter': 0.55, 'lanlan-clover-octahedron-cube': 0.65, 'mefferts-pyraminx-diamond': 0.6, 'oskar-sloppy-3x3x3': 0.6, 'verypuzzle-stingray': 0.65 };

export function checkScrambles(share: number, of: number): void {
describe.each(ASSORTED.map((p) => [p.id] as const).filter((_, i) => i % of === share))('scrambles of %s', (id) => {
  const setup = lazy(() => {
    const model = modelOf(specOf(id));
    const seeds = model.spec.jumbles ? [1, 2] : model.count > 120 || id === 'fangshi-limcube-3x3-dreidel-v2' ? [1, 2, 3, 4] : Array.from({ length: 12 }, (_, i) => i + 1);
    // Where finding one takes long, one new one and some of those that the page plays first.
    const ready = readyScrambles<PortableScramble>(id, seeds.length - 1);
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
        }
      });
      expect(model.pieces.map((_, i) => listed.orientation(i))).toEqual(model.pieces.map((_, i) => st.orientation(i)));
      expect(st.isSolved()).toBe(false);
      if (model.spec.jumbles) {
        expect(st.inShape()).toBe(false);
        expect(intact(st)).toBeLessThan(0.4);
        expect(st.free().length).toBeGreaterThan(1);
      }
      for (const t of [...s.turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
      expect(st.isSolved()).toBe(true);
    }
    expect(mean(home)).toBeLessThan(HOME[id] ?? 0.45);
    // The Hydrangea's petals do not touch as pieces of other puzzles do, and the middles of the barrel's are far apart.
    if (id !== 'dayan-hydrangea' && id !== 'diansheng-galaxy-barrel-2x2') expect(mean(together)).toBeLessThan(0.4);
  });

  it('reach the page from the worker unchanged', () => {
    const { model, list } = setup();
    if (!model.spec.jumbles) return;
    const other = modelOf(specOf(id));
    const s = hydrateScramble(other, structuredClone((list[1] ?? list[0])()));
    const st = State.solved(other);
    for (const t of s.turns) expect(st.apply(t)).toBe(true);
    expect(st.isSolved()).toBe(false);
  });
});
}
