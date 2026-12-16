import { describe, expect, it } from 'vitest';
import { FACES } from '../../src/dreidel/geometry';
import { parseTurns, resolveAlgorithm, invertTurn, turnFor } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { DreidelState } from '../../src/dreidel/state';

const model = buildModel();

function run(text: string, st = DreidelState.solved(model)) {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(p.error);
  const r = resolveAlgorithm(st, p.turns);
  if (!r.ok) throw new Error(r.error);
  for (const t of r.turns) st.apply(t);
  return { st, turns: r.turns };
}

describe('Dreidel pieces', () => {
  it('has the cells found independently by tools/dreidel/pieces.py', () => {
    expect(model.pieces.length).toBe(123);
    expect(model.shapes.length).toBe(8);
    expect(model.pieces.filter((p) => p.kind === 'cap').length).toBe(8);
    expect(model.pieces.filter((p) => p.kind === 'centre').length).toBe(6);
    expect(model.pieces.filter((p) => p.kind === 'kite').length).toBe(12);
    expect(model.pieces.filter((p) => p.kind === 'core').length).toBe(1);
  });
  it('shows 29 stickers on every face and 174 in all', () => {
    const per = new Map<string, number>();
    for (const p of model.pieces) for (const s of p.stickers) per.set(s.color, (per.get(s.color) ?? 0) + 1);
    for (const f of FACES) expect(per.get(f)).toBe(29);
    expect([...per.values()].reduce((a, b) => a + b, 0)).toBe(174);
  });
  it('starts solved with every turn of a doctrinaire cube free', () => {
    const st = DreidelState.solved(model);
    expect(st.isSolved()).toBe(true);
    expect(st.freeTurns().sort()).toMatchInlineSnapshot(`
      [
        "B",
        "D",
        "E",
        "F",
        "L",
        "M",
        "R",
        "S",
        "U",
        "dbl",
        "dbr",
        "dfl",
        "dfr",
        "ubl",
        "ubr",
        "ufl",
        "ufr",
      ]
    `);
  });
});

describe('Dreidel turns', () => {
  it('face turns have order 4 and slices too', () => {
    for (const m of ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S']) {
      const { st } = run(`${m} ${m} ${m} ${m}`);
      expect(st.isHome()).toBe(true);
    }
  });
  it('corner turns have order 6 and 60 degree turns shape-shift', () => {
    const { st } = run('ufr');
    expect(st.isSolved()).toBe(false);
    expect(st.isCubeShape()).toBe(false);
    expect(run('ufr ufr ufr ufr ufr ufr').st.isHome()).toBe(true);
    expect(run('ufr2').st.isCubeShape()).toBe(true);
  });
  it('R U R\' U\' is undone by its inverse', () => {
    const { st, turns } = run("R U R' U'");
    expect(st.isSolved()).toBe(false);
    for (const t of [...turns].reverse()) st.apply(invertTurn(t));
    expect(st.isHome()).toBe(true);
  });
  it('turnFor / invertTurn round trip', () => {
    const t = turnFor('ufr', 1, 120);
    expect(invertTurn(invertTurn(t))).toEqual(t);
  });
});
