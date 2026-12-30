import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { MODS_357 } from '../../src/gridmods/mods357';
import { mulberry32, scramble, tidy } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { checkBodies } from './bodies';

const IDS = Object.keys(MODS_357) as GridModId[];
checkBodies(IDS);

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { grips } = model.spec;
  /** Of which kind a piece is: thick on the outside, or inner, or in the middle, along each axis. */
  const kinds = model.pieces.map((p) => p.block.lo.map((lo, k) => (!Number.isFinite(lo) || !Number.isFinite(p.block.hi[k]) ? 'o' : Math.abs(lo + p.block.hi[k]) < 1e-6 ? 'm' : 'i')).join(''));

  it('has the outer pieces of a 3×5×7 and the layers of one', () => {
    expect(model.pieces).toHaveLength(3 * 5 * 7 - 1 * 3 * 5);
    expect(grips.map((g) => g.name).sort()).toEqual(['2B', '2F', '2L', '2R', '3B', '3F', 'B', 'D', 'F', 'L', 'R', 'U']);
    expect(State.solved(model).free().size).toBe(12);
  });

  it('takes a half turn of every layer in the solved puzzle, and then the same layer back', () => {
    grips.forEach((_, grip) => {
      const s = State.solved(model);
      expect(s.apply({ grip, steps: 2 })).toBe(true);
      expect(s.apply({ grip, steps: 2 })).toBe(true);
      expect(s.isSolved()).toBe(true);
    });
  });

  it('blocks a layer that a thick piece reaches into after a quarter turn', () => {
    const s = State.solved(model);
    const [first, second] = parseTurns(model, "R F2");
    expect(s.apply(first)).toBe(true);
    expect(s.apply(second)).toBe(false);
  });

  it('lists turns of one layer that only its axis lies between as one', () => {
    const [u, d, back] = parseTurns(model, "U D2 U'");
    expect(tidy(model, [u, d, back])).toEqual([d]);
    expect(tidy(model, [u, d, u])).toEqual([{ grip: u.grip, steps: 2 }, d]);
  });

  it('moves every kind of piece and turns every layer in its scrambles', () => {
    const seeds = 12;
    const moved = new Map<string, number>();
    const used = new Array<number>(grips.length).fill(0);
    let quarters = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const s = State.solved(model);
      const turns = scramble(model, mulberry32(seed));
      expect(tidy(model, turns)).toEqual(turns);
      for (const t of turns) {
        expect(s.apply(t)).toBe(true);
        used[t.grip]++;
        if (Math.abs(t.steps) === 1) quarters++;
      }
      // Not left almost shut.
      expect(s.free().size).toBeGreaterThanOrEqual(6);
      kinds.forEach((k, i) => s.turnOf(i) !== 0 && moved.set(k, (moved.get(k) ?? 0) + 1));
    }
    used.forEach((n, g) => expect(n, grips[g].name).toBeGreaterThan(0));
    // A face's middle piece only ever turns where it is, so it ends up as it started about half the time.
    for (const k of new Set(kinds)) expect((moved.get(k) ?? 0) / seeds / kinds.filter((x) => x === k).length, k).toBeGreaterThan(0.3);
    expect(quarters / seeds).toBeGreaterThan(5);
  });
});
