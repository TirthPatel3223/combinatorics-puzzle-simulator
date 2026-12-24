import { describe, expect, it } from 'vitest';
import { checkSequence, parseSequence } from '../../src/camosq2/notation';
import { CORNER_TURNS, WEDGE_ROUNDS, generateScramble } from '../../src/camosq2/scramble';
import { CamoState, RINGS, invertMove } from '../../src/camosq2/state';

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const play = (moves: ReturnType<typeof generateScramble>['moves']) => {
  const s = CamoState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

describe('2x2x6 SQ2: scrambles', () => {
  it('are legal, start from solved, are listed whole and undo to solved', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { moves, text } = generateScramble(rng(seed));
      expect(text.split(' ').length).toBe(moves.length);
      const listed = parseSequence(text);
      expect(listed).toEqual(moves);
      checkSequence(CamoState.solved(), listed);
      const s = play(listed);
      expect(s.isSolved()).toBe(false);
      for (const m of [...listed].reverse()) s.apply(invertMove(m));
      expect(s.isSolved()).toBe(true);
    }
  });

  it('use both rings at both ends and turn every half', () => {
    const { moves } = generateScramble(rng(4));
    const used = new Set(moves.map((m) => (m.kind === 'ring' ? m.face + m.ring : m.face)));
    for (const t of ['Uo', 'Ui', 'Do', 'Di']) expect(used.has(t), t).toBe(true);
    const all = new Set(Array.from({ length: 20 }, (_, i) => generateScramble(rng(i)).moves).flat().map((m) => m.face));
    expect(all.size).toBe(6);
  });

  /** Averages over many scrambles, next to what a random deal gives. */
  const measure = (rounds: number, turns: number, n = 300) => {
    let pairs = 0;
    let home = 0;
    let sameEnd = 0;
    const axes = [0, 0, 0];
    let shapes = 0;
    for (let i = 0; i < n; i++) {
      const s = play(generateScramble(rng(7000 + i), rounds, turns).moves);
      pairs += s.pairs();
      for (const r of RINGS) {
        s.wedges[r].forEach((w, slot) => {
          if (w === slot) home++;
          // started at the same end of the puzzle as the corner that holds it
          if (((w >> 2) & 2) === ((slot >> 2) & 2)) sameEnd++;
        });
      }
      for (let c = 0; c < 8; c++) axes[s.axisOf(c).findIndex((v) => Math.abs(v) > 0.5)]++;
      if (!s.isCuboid()) shapes++;
    }
    return { pairs: pairs / n, home: home / n, sameEnd: sameEnd / n / 64, axes: axes.map((a) => a / n / 8), shapes: shapes / n };
  };

  it('mix the wedges and the corners as well as a random deal', () => {
    // Random deal: 48 places for a pair, each one with chance 24/32 · 1/31, make 1.16 pairs, 2 wedges in their own slot, half at their own end, axes 1/3 each.
    const few = measure(8, CORNER_TURNS);
    const m = measure(WEDGE_ROUNDS, CORNER_TURNS);
    console.log('rounds 8', few, 'rounds', WEDGE_ROUNDS, m);
    expect(few.pairs).toBeGreaterThan(m.pairs);
    expect(m.pairs).toBeGreaterThan(0.9);
    expect(m.pairs).toBeLessThan(1.65);
    expect(m.home).toBeGreaterThan(1.6);
    expect(m.home).toBeLessThan(2.4);
    expect(Math.abs(m.sameEnd - 0.5)).toBeLessThan(0.02);
    for (const a of m.axes) expect(Math.abs(a - 1 / 3)).toBeLessThan(0.05);
    expect(m.shapes).toBeGreaterThan(0.99);
  });
});
