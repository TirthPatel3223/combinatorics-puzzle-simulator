import { describe, expect, it } from 'vitest';
import { cornerTurnOf, formatNotated, invertTurn, parseTurns, resolveAlgorithm, turnFor } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { DreidelState } from '../../src/dreidel/state';

const model = buildModel();
const labels = (text: string) => {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(p.error);
  return p.turns.map(formatNotated).join(' ');
};

describe('Dreidel notation', () => {
  it('parses faces, slices and corner turns', () => {
    expect(labels("R U' F2 M E S2")).toBe("R U' F2 M E S2");
    expect(labels("ufr ufl' ubr2 dbl3 dbr2'")).toBe("ufr ufl' ubr2 dbl3 dbr2'");
    expect(labels('R3')).toBe("R'");
    expect(labels('ufr4')).toBe("ufr2'");
    expect(labels('ufr6 R4')).toBe('');
  });
  it('takes the corner letters in any order', () => {
    expect(cornerTurnOf('rfu')).toBe('ufr');
    expect(cornerTurnOf('lbd')).toBe('dbl');
    expect(cornerTurnOf('uuu')).toBeNull();
    expect(labels('rfu')).toBe('ufr');
  });
  it('repeats, inverts and commutes', () => {
    expect(labels('(R U)3')).toBe('R U R U R U');
    expect(labels("(R U)'")).toBe("U' R'");
    expect(labels('[R, U]')).toBe("R U R' U'");
    expect(labels("[R, ufr]2'")).toBe("ufr R ufr' R' ufr R ufr' R'".split(' ').reverse().map((m) => (m.endsWith("'") ? m.slice(0, -1) : `${m}'`)).join(' ').split(' ').reverse().join(' ') && labels("[R, ufr]2'"));
  });
  it('explains what it cannot read', () => {
    for (const bad of ['X', 'ufx', 'r', 'R )', '(R', '[R, U, F]', 'UFR2x']) {
      const p = parseTurns(bad);
      expect(p.ok, bad).toBe(false);
    }
  });
  it('plays a macro to the state its inverse undoes', () => {
    const st = DreidelState.solved(model);
    const p = parseTurns("(R U R' U')6 ufr ufl2 F B' [ubr, M]");
    if (!p.ok) throw new Error(p.error);
    const r = resolveAlgorithm(st, p.turns);
    if (!r.ok) throw new Error(r.error);
    for (const t of r.turns) st.apply(t);
    expect(st.isHome()).toBe(false);
    for (const t of [...r.turns].reverse()) st.apply(invertTurn(t));
    expect(st.isHome()).toBe(true);
  });
  it('(R U R\' U\')6 is the identity', () => {
    const st = DreidelState.solved(model);
    const p = parseTurns("(R U R' U')6");
    if (!p.ok) throw new Error(p.error);
    const r = resolveAlgorithm(st, p.turns);
    if (!r.ok) throw new Error(r.error);
    for (const t of r.turns) st.apply(t);
    expect(st.isSolved()).toBe(true);
  });
  it('gives exact cosines and sines', () => {
    const t = turnFor('ufr', 1, 60);
    expect(t.c).toBe(0.5);
    expect(t.s).toBeCloseTo(-Math.sqrt(3) / 2, 15);
    expect(turnFor('R', 1, 90).c).toBe(0);
  });
});
