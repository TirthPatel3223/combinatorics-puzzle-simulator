import { describe, expect, it } from 'vitest';
import { type Move, opposite } from '../../src/fto/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/fto/notation';
import { PIECES, PIECE_COUNT, STICKER_COUNT, SURFACE_PIECE_COUNT } from '../../src/fto/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/fto/scramble';
import { FtoState } from '../../src/fto/state';

const play = (moves: readonly Move[]) => {
  const s = FtoState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

describe('scramble', () => {
  it('never repeats a face or creates redundant opposite-face A B A runs', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const lines = scrambleLines(seeded(seed));
      expect(lines).toHaveLength(3);
      for (const l of lines) expect(l).toHaveLength(MOVES_PER_LINE);
      const flat = lines.flat();
      for (let i = 1; i < flat.length; i++) {
        expect(flat[i].face).not.toBe(flat[i - 1].face);
        if (i >= 2 && flat[i].face === flat[i - 2].face) {
          expect(opposite(flat[i].face)).not.toBe(flat[i - 1].face);
        }
      }
    }
  });

  it('is deterministic for a seed, replays from its text and undoes to solved', () => {
    const moves = scrambleMoves(seeded(7));
    expect(scrambleMoves(seeded(7))).toEqual(moves);
    const a = play(moves);
    const b = play(parseSequence(moves.map(formatMove).join(' ')));
    for (let i = 0; i < PIECE_COUNT; i++) expect(a.poseIndex(i)).toBe(b.poseIndex(i));
    for (const m of invertSequence(moves)) a.apply(m);
    expect(a.isSolved()).toBe(true);
  });

  it('mixes corners, edges and both centre orbits', () => {
    let wrong = 0;
    const touched = new Set<number>();
    for (let seed = 1; seed <= 300; seed++) {
      const s = play(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        if (p.stickers.length > 0 && s.poseIndex(i) !== 0) touched.add(i);
      });
    }
    // Random state has 3/4 = 75.0% of stickers off their home face (each orbit spans 4 faces)
    expect(wrong / 300 / STICKER_COUNT).toBeGreaterThan(0.72);
    expect(wrong / 300 / STICKER_COUNT).toBeLessThan(0.78);
    expect(touched.size).toBe(SURFACE_PIECE_COUNT);
  });
});
