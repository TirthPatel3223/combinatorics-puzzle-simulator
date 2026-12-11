import { describe, expect, it } from 'vitest';
import { formatSequence, parseSequence } from '../../src/square1/notation';
import { MIN_MOVES, generateScramble } from '../../src/square1/scramble';
import { randomState, solve, tables } from '../../src/square1/solver';
import { PIECES, Square1State } from '../../src/square1/state';

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe('Square-1 scrambles', () => {
  it('knows the 3678 shapes with a free slice, all of them solvable', () => {
    const t = tables();
    expect(t.shape.shapes).toHaveLength(3678);
    expect([...t.shape.distance].every((d) => d >= 0 && d <= 7)).toBe(true);
    expect([...t.corners].every((d) => d >= 0)).toBe(true);
    expect([...t.edges].every((d) => d >= 0)).toBe(true);
  });

  it('solves random positions', () => {
    const random = seeded(3);
    for (let i = 0; i < 200; i++) {
      const state = randomState(random);
      expect(state.canSlash()).toBe(true);
      const s = state.clone();
      for (const m of solve(state, { random, attempts: 2 })) s.apply(m);
      expect(s.isSolved(), state.key()).toBe(true);
    }
  }, 60_000);

  it('draws positions evenly: each piece is as likely in either layer, the middle either way', () => {
    const random = seeded(11);
    const top = new Array<number>(16).fill(0);
    let flipped = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const s = randomState(random);
      PIECES.forEach((_, id) => (top[id] += s.where(id).layer === 0 ? 1 : 0));
      flipped += s.flipped ? 1 : 0;
    }
    for (const count of [...top, flipped]) expect(Math.abs(count / n - 0.5)).toBeLessThan(0.04);
  });

  it('writes scrambles that play from solved, with every move listed', () => {
    const random = seeded(2026);
    for (let i = 0; i < 100; i++) {
      const scramble = generateScramble(random);
      expect(scramble.moves.length).toBeGreaterThanOrEqual(MIN_MOVES);
      expect(parseSequence(scramble.text)).toEqual(scramble.moves);
      expect(formatSequence(scramble.moves)).toBe(scramble.text);
      const s = Square1State.solved();
      // apply() throws on a blocked slash, so this also shows every move is possible.
      for (const m of scramble.moves) s.apply(m);
      // WCA 4b3: the position must allow a slash straight away.
      expect(s.canSlash()).toBe(true);
      expect(s.isSolved()).toBe(false);
    }
  }, 60_000);
});
