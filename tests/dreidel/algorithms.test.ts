import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { ALGORITHMS, FLUSH_ALGORITHMS, KEEP_ALGORITHMS, SHIFT_ALGORITHMS } from '../../src/dreidel/algorithms';
import { bondsKept, solvedBonds } from '../../src/dreidel/bonds';
import { type Notated, parseTurns, turnFor } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { generateScramble } from '../../src/dreidel/scramble';
import { DreidelState } from '../../src/dreidel/state';
import { VARIANT_COUNT, algVariant } from '../../src/dreidel/variants';

const model = buildModel();
const bonds = solvedBonds(model);

function run(seq: readonly Notated[], st = DreidelState.solved(model)) {
  for (const n of seq) st.apply(turnFor(n.turn, n.dir, n.degrees));
  return st;
}
function notate(text: string): Notated[] {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(p.error);
  return p.turns;
}
function effect(st: DreidelState) {
  const kinds: Record<string, number> = {};
  model.pieces.forEach((p, i) => {
    if (st.orient[i] !== 0) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
  });
  return { moved: st.displaced(), askew: st.askew().length, kinds };
}

describe('Dreidel algorithms (found by tools/dreidel/search.gen.ts)', () => {
  it('do what the catalogue says, exactly', () => {
    for (const a of ALGORITHMS) {
      const e = effect(run(notate(a.text)));
      expect(e, a.name).toEqual({ moved: a.moved, askew: a.askew, kinds: a.kinds });
      if (a.broken !== undefined) expect(bonds.length - bondsKept(bonds, run(notate(a.text))).all, a.name).toBe(a.broken);
    }
  });
  it('keep the shape, or leave pieces sticking out, as classed', () => {
    for (const { alg, turns } of [...KEEP_ALGORITHMS, ...FLUSH_ALGORITHMS, ...SHIFT_ALGORITHMS]) {
      const st = run(turns);
      expect(st.isCubeShape(), alg.name).toBe(alg.kind !== 'shift');
      expect(st.isSolved(), alg.name).toBe(false);
    }
    expect(ALGORITHMS.length).toBe(KEEP_ALGORITHMS.length + FLUSH_ALGORITHMS.length + SHIFT_ALGORITHMS.length);
  });
  it('flush algorithms use a 60 degree turn, come back flush and break many bonds', () => {
    expect(FLUSH_ALGORITHMS.length).toBe(11);
    for (const { alg, turns } of FLUSH_ALGORITHMS) {
      expect(turns.some((n) => n.turn.length === 3 && n.degrees === 60), alg.name).toBe(true);
      expect(alg.askew, alg.name).toBe(0);
      expect(alg.broken, alg.name).toBeGreaterThanOrEqual(27);
    }
  });
  it('are not 3x3 moves: they move pieces inside the corner units only', () => {
    const st = run(KEEP_ALGORITHMS[0].turns);
    for (const [i, p] of model.pieces.entries()) {
      if (st.orient[i] !== 0) expect(['bit', 'wing', 'cap'], p.kind).toContain(p.kind);
    }
  });
  it('have 48 variants that all do the same to the pieces in their place', () => {
    for (const { alg, turns } of [...KEEP_ALGORITHMS, ...FLUSH_ALGORITHMS, ...SHIFT_ALGORITHMS]) {
      const base = effect(run(turns));
      const seen = new Set<string>();
      for (let v = 0; v < VARIANT_COUNT; v++) {
        const st = run(algVariant(turns, v));
        expect(effect(st), `${alg.name} variant ${v}`).toEqual(base);
        seen.add([...st.orient].join(','));
      }
      // the rotations and mirrors really put it in different places
      expect(seen.size, alg.name).toBeGreaterThanOrEqual(3);
    }
  }, 60_000); // many full-length runs; exceeds the 5 s default under full-suite load
  it('are carried to the identity by the identity variant', () => {
    expect(algVariant(KEEP_ALGORITHMS[0].turns, 0)).toEqual([...KEEP_ALGORITHMS[0].turns]);
  });
});

describe('Dreidel algorithm scramble', () => {
  it('uses the algorithms: parenthesised groups, every kind present, out of shape', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = generateScramble(model, mulberry32(seed));
      expect(s.groups.filter((g) => g.startsWith('(')).length).toBeGreaterThanOrEqual(8);
      const st = run(s.turns.map((t) => ({ turn: t.turn, dir: (t.angle < 0 ? 1 : -1) as 1 | -1, degrees: Math.round(Math.abs(t.angle) * 180 / Math.PI) })));
      expect(st.isCubeShape()).toBe(false);
      expect(s.text.length).toBeGreaterThan(100);
    }
  });
  it('moves the unit pieces and the edges of every layer', () => {
    const moved = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const st = DreidelState.solved(model);
      for (const t of generateScramble(model, mulberry32(seed * 7)).turns) st.apply(t);
      model.pieces.forEach((p, i) => {
        if (st.orient[i] !== 0) moved.add(p.kind);
      });
    }
    for (const k of ['centre', 'kite', 'cap', 'wing', 'bit']) expect(moved.has(k), k).toBe(true);
  });
});
