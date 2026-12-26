import { describe, expect, it } from 'vitest';
import { type Move, axisOf } from '../../src/masterfto/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/masterfto/notation';
import { PIECES, PIECE_COUNT, STICKER_COUNT, SURFACE_PIECE_COUNT } from '../../src/masterfto/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/masterfto/scramble';
import { MasterFtoState } from '../../src/masterfto/state';

const play = (moves: readonly Move[]) => {
  const s = MasterFtoState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

describe('scramble', () => {
  it('never repeats the same face/depth consecutively along the same axis', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const lines = scrambleLines(seeded(seed));
      expect(lines).toHaveLength(5);
      for (const l of lines) expect(l).toHaveLength(MOVES_PER_LINE);
      const flat = lines.flat();
      let axis = -1;
      let used = new Set<string>();
      for (const m of flat) {
        const tag = `${m.face}:${m.from}-${m.to}`;
        if (axisOf(m.face) === axis) {
          expect(used.has(tag)).toBe(false);
        } else {
          axis = axisOf(m.face);
          used = new Set();
        }
        used.add(tag);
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

  it('mixes corners, both edge orbits and all centre orbits (including mid-centres)', () => {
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
    expect(wrong / 300 / STICKER_COUNT).toBeGreaterThan(0.71);
    expect(wrong / 300 / STICKER_COUNT).toBeLessThan(0.79);
    expect(touched.size).toBe(SURFACE_PIECE_COUNT);
  });
});
