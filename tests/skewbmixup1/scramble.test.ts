import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { invertTurn, parseTurns, resolveAlgorithm } from '../../src/skewbmixup1/notation';
import { buildModel } from '../../src/skewbmixup1/pieces';
import { generateScramble, mixedSlots } from '../../src/skewbmixup1/scramble';
import { Mixup1State } from '../../src/skewbmixup1/state';

describe('Mixup II / III algorithmic + shape-shifting scramble', () => {
  for (const v of [2, 3] as const) {
    it(`V${v} scramble is legal, splits sectors across halves, and ends shape-shifted across orbits`, () => {
      const model = buildModel(v);
      for (let seed = 1; seed <= 10; seed++) {
        const s = generateScramble(model, mulberry32(seed));
        const parsed = parseTurns(s.text, v);
        expect(parsed.ok).toBe(true);
        if (!parsed.ok) continue;

        const st = Mixup1State.solved(model);
        const res = resolveAlgorithm(st, parsed.turns);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;

        for (const t of res.turns) st.apply(t);
        expect(st.isSkewbAligned()).toBe(true);
        expect(st.isSolved()).toBe(false);
        expect(st.isCubeShape()).toBe(false);
        expect(st.protrudingSectors()).toBeGreaterThan(0);
        expect(mixedSlots(st)).toBeGreaterThanOrEqual(18);

        for (let i = res.turns.length - 1; i >= 0; i--) {
          st.apply(invertTurn(res.turns[i], v));
        }
        expect(st.isSolved()).toBe(true);
      }
    });
  }
});
