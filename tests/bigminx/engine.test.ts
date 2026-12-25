import { describe, expect, it } from 'vitest';
import { BIGMINX_IDS } from '../../src/bigminx/ids';
import { bigminxModel } from '../../src/bigminx/model';
import { formatMove, parseSequence } from '../../src/bigminx/notation';
import { scrambleLength, scrambleMoves } from '../../src/bigminx/scramble';
import { BigminxState } from '../../src/bigminx/state';
import { invertMove } from '../../src/petaminx/geometry';
import { mulberry32 } from '../../src/puzzle/moves';

const CUTS = { '1x1-megaminx': 0, 'shengshou-examinx': 5, 'shengshou-zettaminx': 6, 'shengshou-yottaminx': 7, 'shengshou-ronnaminx': 8 } as const;

describe.each(BIGMINX_IDS.filter((id) => id !== '1x1-megaminx'))('%s', (id) => {
  const model = bigminxModel(id);
  const k = CUTS[id];
  it('has the pieces and tiles of a minx with 2k + 1 layers', () => {
    expect(model.spec.cuts).toHaveLength(k);
    expect(model.pieces).toHaveLength(60 * k * k + 2);
    // Per face: 5 corners, 5 (2k - 1) edge tiles, 5 (k - 1)(2k - 1) + ... = 1 + 5k + 10 k (k - 1) / 2 * 2 in all.
    const corners = 60;
    const edges = 60 * (2 * k - 1);
    expect(model.kinds.filter((x) => x.stickers.length === 3).reduce((n, x) => n + x.home.length * 3, 0)).toBe(corners);
    expect(model.kinds.filter((x) => x.stickers.length === 2).reduce((n, x) => n + x.home.length * 2, 0)).toBe(edges);
    expect(model.kinds.filter((x) => x.home.length === 12)).toHaveLength(1);
  });
  it('turns every layer five times round to where it was, and undoes a scramble', () => {
    const s = BigminxState.solved(model);
    for (let layer = 0; layer < k; layer++) {
      const move = { face: 1, k: 1, layer };
      const n = s.members(move).length;
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < 5; i++) {
        expect(s.isSolved()).toBe(i === 0);
        s.apply(move);
      }
      expect(s.isSolved()).toBe(true);
    }
    const moves = scrambleMoves(k, mulberry32(3), 60);
    moves.forEach((m) => s.apply(m));
    expect(s.isSolved()).toBe(false);
    [...moves].reverse().forEach((m) => s.apply(invertMove(m)));
    expect(s.isSolved()).toBe(true);
  });
  it('reads back what it writes, slices included, and has no wide turns', () => {
    const moves = scrambleMoves(k, mulberry32(8), 200);
    expect(parseSequence(moves.map(formatMove).join(' '), k)).toEqual(moves);
    expect(new Set(moves.map((m) => m.layer)).size).toBe(k);
    expect(() => parseSequence(`${k + 1}R`, k)).toThrow();
    expect(() => parseSequence('Rw', k)).toThrow();
  });
});

it('scrambles longer with more layers, and mixes the tiles', () => {
  expect(scrambleLength(8)).toBeGreaterThan(scrambleLength(5));
  const model = bigminxModel('shengshou-examinx');
  const s = BigminxState.solved(model);
  scrambleMoves(5, mulberry32(1)).forEach((m) => s.apply(m));
  // Left to chance 11 of 12 tiles are off their face; however the puzzle is held, a few more fit.
  expect(s.wrongStickers() / model.stickers).toBeGreaterThan(0.85);
});

it('knows the 1x1 as one piece with twelve stickers and no turns', () => {
  const m = bigminxModel('1x1-megaminx');
  expect(m.stickers).toBe(12);
  expect(m.spec.cuts).toHaveLength(0);
});
