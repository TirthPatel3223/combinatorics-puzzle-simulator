import { describe, expect, it } from 'vitest';
import { OPPOSITE } from '../../src/deceth/geometry';
import { parseTurns, resolveAlgorithm } from '../../src/deceth/notation';
import { buildModel } from '../../src/deceth/pieces';
import { HALF_TURNS, MIN_FREE, generateScramble, randomEdges, scrambleMoveMs } from '../../src/deceth/scramble';
import { DecethState } from '../../src/deceth/state';
import { mulberry32 } from '../../src/puzzle/moves';

const model = buildModel();
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** Replay the written scramble from solved, checking every turn is possible. */
function replay(text: string): DecethState {
  const parsed = parseTurns(text);
  if (!parsed.ok) throw new Error(parsed.error);
  const res = resolveAlgorithm(DecethState.solved(model), parsed.turns);
  if (!res.ok) throw new Error(res.error);
  const state = DecethState.solved(model);
  for (const t of res.turns) state.apply(t);
  return state;
}

describe('scramble', () => {
  it('never wastes a turn', () => {
    const edges = randomEdges(2000, mulberry32(7));
    edges.forEach((e, i) => {
      expect(e).not.toBe(edges[i - 1]);
      if (e === edges[i - 2]) expect(edges[i - 1]).not.toBe(OPPOSITE[e]);
    });
    expect(new Set(edges).size).toBe(12);
  });

  it('is 180° turns that keep the cube shape, written out in full', () => {
    const lengths = new Set<number>();
    for (const seed of SEEDS) {
      const s = generateScramble(model, mulberry32(seed));
      lengths.add(s.turns.length);
      expect(s.turns.every((t) => t.kind === 'half' && t.layer === 'cap')).toBe(true);
      expect(s.text.split(' ')).toHaveLength(s.turns.length);
      expect(replay(s.text).equals(s.state)).toBe(true);
      expect(s.state.isCubeShape()).toBe(true);
      expect(s.state.isColourSolved()).toBe(false);
    }
    // Both parities: the length varies by one turn.
    expect([...lengths].sort()).toEqual([HALF_TURNS, HALF_TURNS + 1]);
  });

  it('can also jumble: legal turns only, shape broken, grips left to work with', () => {
    for (const seed of SEEDS) {
      const s = generateScramble(model, mulberry32(seed), 'jumble');
      expect(s.turns.filter((t) => t.kind === 'stop').length).toBeGreaterThan(0);
      expect(replay(s.text).equals(s.state)).toBe(true);
      expect(s.state.isCubeShape()).toBe(false);
      expect(s.state.freeEdges().length).toBeGreaterThanOrEqual(MIN_FREE);
    }
  }, 60_000);

  it('is repeatable for a seed and different between seeds', () => {
    const text = (seed: number) => generateScramble(model, mulberry32(seed), 'jumble').text;
    expect(text(3)).toBe(text(3));
    expect(text(3)).not.toBe(text(4));
  });

  it('plays in a few seconds, faster per move the longer it is', () => {
    expect(scrambleMoveMs(81) * 81).toBeLessThanOrEqual(10_000);
    expect(scrambleMoveMs(75)).toBeLessThan(scrambleMoveMs(60));
    expect(scrambleMoveMs(10_000)).toBeGreaterThan(40);
  });
});
