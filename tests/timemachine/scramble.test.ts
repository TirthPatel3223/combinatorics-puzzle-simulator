import { describe, expect, it } from 'vitest';
import { formatSequence, parseSequence } from '../../src/timemachine/notation';
import { SCRAMBLE_LENGTH, applyScramble, generateScramble } from '../../src/timemachine/scramble';
import { PIECES, TimeMachineState } from '../../src/timemachine/state';

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** Mean over many scrambles of how many things are out of place after `n` moves. */
function mixing(n: number, runs = 300) {
  const random = seeded(1000 + n);
  let wrong = 0;
  let order = 0;
  let body = 0;
  let solved = 0;
  for (let i = 0; i < runs; i++) {
    const s = applyScramble(generateScramble(random, n));
    wrong += s.wrongWheel();
    order += s.misplaced();
    if (!s.bodySolved()) body++;
    if (s.isSolved()) solved++;
  }
  return { wrong: wrong / runs, order: order / runs, bodyScrambled: body / runs, solved };
}

describe('Time Machine scrambles', () => {
  it('the scramble length mixes the rings as well as it ever will (and the 2x2 too)', () => {
    const rows = [10, 20, 30, 40, 60].map((n) => ({ n, ...mixing(n) }));
    const at = (n: number) => rows.find((r) => r.n === n)!;
    // Sectors on the wrong wheel stop rising: 40 moves are as mixed as 60.
    expect(at(SCRAMBLE_LENGTH).wrong).toBeGreaterThan(at(60).wrong * 0.93);
    expect(at(SCRAMBLE_LENGTH).bodyScrambled).toBeGreaterThan(0.95);
    expect(at(SCRAMBLE_LENGTH).solved).toBe(0);
  });

  it('lists exactly the moves it plays, and the text reads back to the same position', () => {
    const random = seeded(7);
    for (let i = 0; i < 25; i++) {
      const s = generateScramble(random);
      expect(s.moves).toHaveLength(SCRAMBLE_LENGTH);
      const again = TimeMachineState.solved();
      for (const m of parseSequence(s.text)) again.apply(m);
      expect(again.key()).toBe(applyScramble(s).key());
      expect(formatSequence(s.moves)).toBe(s.text);
    }
  });

  it('never leaves the puzzle solved, and moves sectors between wheels', () => {
    const random = seeded(99);
    for (let i = 0; i < 50; i++) {
      const s = applyScramble(generateScramble(random));
      expect(s.isSolved()).toBe(false);
      expect(s.wrongWheel() + s.misplaced()).toBeGreaterThan(0);
      expect(new Set(s.ring).size).toBe(PIECES);
    }
  });
});
