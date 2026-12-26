import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { bondsKept, solvedBonds } from '../../src/dreidel/bonds';
import { CORNERS, LAYER_TURNS } from '../../src/dreidel/geometry';
import { turnFor } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { generateScramble } from '../../src/dreidel/scramble';
import { DreidelState } from '../../src/dreidel/state';

const model = buildModel();
const bonds = solvedBonds(model);

/** The old scramble: random layer turns and 120 degree corner turns, then a few 60 degree turns. */
function randomWalk(rnd: () => number, n: number, shift: number): DreidelState {
  const st = DreidelState.solved(model);
  for (let k = 0; k < n; k++) {
    const dir = rnd() < 0.5 ? 1 : -1;
    if (rnd() < 0.35) st.apply(turnFor(CORNERS[Math.floor(rnd() * 8)].turn, dir, k < n - shift ? 120 : 60));
    else st.apply(turnFor(LAYER_TURNS[Math.floor(rnd() * 9)], dir, 90));
  }
  return st;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('Dreidel bonds (pieces still in the same pose relative to a neighbour)', () => {
  it('finds the neighbours of the solved puzzle', () => {
    expect(bonds.length).toBe(378);
    expect(bonds.filter((b) => b.sameUnit).length).toBe(192);
    expect(bondsKept(bonds, DreidelState.solved(model)).all).toBe(378);
  });
  it('a scramble of plain turns leaves nearly every bond, so the scramble has to do more', () => {
    const kept = mean([1, 2, 3, 4, 5].map((s) => bondsKept(bonds, randomWalk(mulberry32(s), 32, 12)).all));
    expect(kept).toBeGreaterThan(60);
  });
  it('the algorithm scramble breaks almost every bond (a long random walk keeps about 8 of 378)', () => {
    const rows = [1, 2, 3, 4, 5, 6].map((s) => {
      const st = DreidelState.solved(model);
      for (const t of generateScramble(model, mulberry32(s * 77)).turns) st.apply(t);
      return bondsKept(bonds, st);
    });
    expect(mean(rows.map((r) => r.all))).toBeLessThan(30);
    expect(mean(rows.map((r) => r.unit))).toBeLessThan(20);
  }, 60000);
});
