import { describe, expect, it } from 'vitest';
import type { Move } from '../../src/masterpyraminx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/masterpyraminx/notation';
import { PIECES, PIECE_COUNT } from '../../src/masterpyraminx/pieces';
import { SCRAMBLE_LAYER_MOVES, scrambleMoves, seeded } from '../../src/masterpyraminx/scramble';
import { MasterPyraminxState } from '../../src/masterpyraminx/state';

const turns = (moves: readonly Move[]) => moves.filter((m) => m.to > 1);
const tips = (moves: readonly Move[]) => moves.filter((m) => m.to === 1);
const play = (moves: readonly Move[]) => {
  const s = MasterPyraminxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

describe('scramble', () => {
  it('is 30 two- and three-layer turns and then at most one turn of each tip', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const moves = scrambleMoves(seeded(seed));
      expect(turns(moves)).toHaveLength(SCRAMBLE_LAYER_MOVES);
      expect(moves.slice(0, SCRAMBLE_LAYER_MOVES)).toEqual(turns(moves));
      expect(new Set(tips(moves).map((m) => m.v)).size).toBe(tips(moves).length);
    }
  });

  it('never repeats a turn within a run at one vertex, so nothing cancels', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const moves = turns(scrambleMoves(seeded(seed)));
      moves.forEach((m, i) => {
        const before = moves[i - 1];
        if (before && before.v === m.v) expect(m.to).toBeGreaterThan(before.to);
      });
    }
  });

  it('is deterministic for a seed, replays from its text and undoes to solved', () => {
    const moves = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(moves);
    const a = play(moves);
    const b = play(parseSequence(moves.map(formatMove).join(' ')));
    for (let i = 0; i < PIECE_COUNT; i++) expect(a.poseIndex(i)).toBe(b.poseIndex(i));
    for (const m of invertSequence(moves)) a.apply(m);
    expect(a.isSolved()).toBe(true);
  });

  it('mixes like a random state', () => {
    let wrong = 0;
    const touched = new Set<number>();
    for (let seed = 1; seed <= 500; seed++) {
      const s = play(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers();
      PIECES.forEach((_, i) => s.poseIndex(i) !== 0 && touched.add(i));
    }
    // a random position has 2/3 of the 24 tip and axial stickers off and 3/4 of the other 40: 46 of 64
    expect(wrong / 500 / 64).toBeGreaterThan(46 / 64 - 0.02);
    expect(wrong / 500 / 64).toBeLessThan(46 / 64 + 0.02);
    expect(touched.size).toBe(PIECE_COUNT);
  });
});
