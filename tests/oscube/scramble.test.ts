import { describe, expect, it } from 'vitest';
import { formatSequence, parseSequence } from '../../src/oscube/notation';
import { SCRAMBLE_LENGTH, applyMoves, generateScramble, randomTurns } from '../../src/oscube/scramble';
import { CORNERS, OsCubeState, TILES, invertMove } from '../../src/oscube/state';

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** Over many mixes of `n` turns: tiles out, corners not beside the neighbours they are solved with, and positions seen. */
function mixing(n: number, runs = 1500) {
  const random = seeded(4000 + n);
  let out = 0;
  let astray = 0;
  let solved = 0;
  const each = new Array<number>(TILES).fill(0);
  for (let r = 0; r < runs; r++) {
    const s = applyMoves(randomTurns(random, n));
    const raised = s.raised();
    raised.forEach((v, k) => (each[k] += v ? 1 : 0));
    out += s.raisedCount();
    for (let i = 1; i < CORNERS; i++) if (s.corners[i].join() !== s.corners[0].join()) astray++;
    if (s.isFlat() || s.isRaised()) solved++;
  }
  return { out: out / runs, astray: astray / runs, solved: solved / runs, each: each.map((v) => v / runs) };
}

describe('OS Cube scrambles', () => {
  it('are long enough to mix the tiles and the colours as well as they ever will be', () => {
    const at = mixing(SCRAMBLE_LENGTH);
    const long = mixing(60);
    console.log('mixing', [2, 4, 6, 8, 12, 20, 60].map((n) => [n, mixing(n)] as const).map(([n, m]) => `${n}: ${m.out.toFixed(2)} out, ${m.astray.toFixed(2)} astray`).join(' | '));
    // An average position has 12.1 of 24 tiles out; a corner taken at random is in one of 24 poses.
    expect(Math.abs(at.out - long.out)).toBeLessThan(0.4);
    expect(at.astray).toBeGreaterThan(6.55);
    // Every single tile moves in and out.
    for (const share of at.each) expect(Math.abs(share - 0.5)).toBeLessThan(0.08);
    expect(at.solved).toBeLessThan(0.01);
  });

  it('are real moves: the text reads back to the same position, and undoing them solves the cube', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const moves = generateScramble(seeded(seed));
      expect(moves).toHaveLength(SCRAMBLE_LENGTH);
      expect(generateScramble(seeded(seed))).toEqual(moves);
      const s = applyMoves(moves);
      expect(applyMoves(parseSequence(formatSequence(moves))).key()).toBe(s.key());
      for (const m of [...moves].reverse()) s.apply(invertMove(m));
      expect(s.key()).toBe(OsCubeState.solved().key());
    }
  });

  it('leave neither solution close, and never turn about one axis twice in a row', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const moves = generateScramble(seeded(seed * 7));
      const out = applyMoves(moves).raisedCount();
      expect(out).toBeGreaterThanOrEqual(6);
      expect(out).toBeLessThanOrEqual(TILES - 6);
      moves.slice(1).forEach((m, i) => expect(m.face >> 1).not.toBe(moves[i].face >> 1));
    }
  });
});
