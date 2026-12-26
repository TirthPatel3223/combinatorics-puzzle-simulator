import { describe, expect, it } from 'vitest';
import { ALGORITHMS, SYMMETRIES, algorithmTurns, playSequence } from '../../src/ajmorphix/algorithms';
import { formatMove, parseSequence } from '../../src/ajmorphix/notation';
import { PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import { AjMorphixModel, AjMorphixState, type Turn } from '../../src/ajmorphix/state';
import { mixing } from '../../src/ajmorphix/scramble';

const model = new AjMorphixModel();

/** Turns played, pieces moved or turned by kind, and solved neighbours split (half-middle, petal-strip, strip-centre). */
function effect(turns: readonly Turn[]): string {
  const st = AjMorphixState.solved(model);
  for (const t of turns) if (!st.apply(t)) return 'blocked';
  if (!st.isTetraShape()) return 'out of shape';
  const n = new Map<string, number>();
  PIECES.forEach((p, i) => {
    if (st.deltaMatrix(i).some((v, k) => Math.abs(v - [1, 0, 0, 0, 1, 0, 0, 0, 1][k]) > 1e-6)) n.set(SHAPES[p.shape].name, (n.get(SHAPES[p.shape].name) ?? 0) + 1);
  });
  const split = mixing(st).joined.map((j) => Math.round(12 * (1 - j)));
  return `${turns.length}: ${[...n].map(([k, c]) => `${c} ${k}`).join(', ')}; split ${split.join('/')}`;
}

describe('algorithms', () => {
  it('do what the docs say', () => {
    expect(ALGORITHMS.map((a) => `${a.name} ${effect(playSequence(model, a.text))}`)).toMatchInlineSnapshot(`
      [
        "Lens swaps 7: 2 centre, 2 strip, 2 petal, 4 half, 2 middle; split 0/0/4",
        "Edge cycle 8: 6 half, 3 middle; split 0/0/0",
        "Face lens cycle 8: 3 centre, 3 strip, 3 petal; split 0/0/6",
        "Face lens swaps 8: 4 strip, 4 petal; split 0/0/4",
        "Centre cycle 10: 3 centre; split 0/0/9",
        "Petal split 10: 2 centre, 4 strip, 2 petal; split 0/2/2",
        "Petal cycle 15: 3 petal; split 0/3/0",
        "Edge split 16: 2 strip, 2 petal, 2 half, 2 middle; split 2/0/2",
        "Half swap 17: 2 centre, 3 strip, 3 petal, 2 half; split 2/0/4",
      ]
    `);
  });

  it('are written in the notation as it is read back', () => {
    for (const a of ALGORITHMS) expect(parseSequence(a.text).map(formatMove).join(' ')).toBe(a.text);
  });

  it('work the same in all 24 symmetries, forwards and backwards', () => {
    expect(SYMMETRIES).toHaveLength(24);
    for (const a of ALGORITHMS) {
      const want = effect(playSequence(model, a.text)).replace(/ .*;/, ' ');
      for (const g of SYMMETRIES) for (const inverse of [false, true]) expect(effect(algorithmTurns(model, a, g, inverse)).replace(/ .*;/, ' '), a.name).toBe(want);
    }
  });
});
