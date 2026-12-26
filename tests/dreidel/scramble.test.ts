import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { FACES, faceOf } from '../../src/dreidel/geometry';
import { invertTurn, parseTurns, resolveAlgorithm } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { generateScramble } from '../../src/dreidel/scramble';
import { DreidelState } from '../../src/dreidel/state';

const model = buildModel();

const play = (turns: readonly Parameters<DreidelState['apply']>[0][]) => {
  const st = DreidelState.solved(model);
  for (const t of turns) st.apply(t);
  return st;
};

describe('Dreidel scramble', () => {
  it('is deterministic for a seed and plays real moves', () => {
    const a = generateScramble(model, mulberry32(11));
    const b = generateScramble(model, mulberry32(11));
    const c = generateScramble(model, mulberry32(12));
    expect(a.text).toBe(b.text);
    expect(a.text).not.toBe(c.text);
    expect(a.turns.length).toBeGreaterThanOrEqual(32);
  });
  it('replays from its own text and undoes to solved', () => {
    for (const seed of [1, 2, 3]) {
      const s = generateScramble(model, mulberry32(seed));
      const parsed = parseTurns(s.text);
      if (!parsed.ok) throw new Error(parsed.error);
      const r = resolveAlgorithm(DreidelState.solved(model), parsed.turns);
      if (!r.ok) throw new Error(r.error);
      const viaText = play(r.turns);
      const direct = play(s.turns);
      expect(viaText.equals(direct)).toBe(true);
      for (const t of [...s.turns].reverse()) direct.apply(invertTurn(t));
      expect(direct.isHome()).toBe(true);
    }
  });
  it('mixes: most stickers off their face, every kind of piece moved, shape shifted', () => {
    let off = 0;
    let total = 0;
    const moved = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const st = play(generateScramble(model, mulberry32(seed * 31)).turns);
      expect(st.isCubeShape()).toBe(false);
      expect(st.isSolved()).toBe(false);
      model.pieces.forEach((p, i) => {
        const normals = st.stickerNormals(i);
        p.stickers.forEach((s, k) => {
          total++;
          if (faceOf(normals[k]) !== s.color) off++;
        });
        if (st.orient[i] !== 0) moved.add(p.kind);
      });
    }
    expect(off / total).toBeGreaterThan(0.8);
    for (const k of ['centre', 'kite', 'cap', 'wing', 'bit']) expect(moved.has(k), k).toBe(true);
    expect(FACES.length).toBe(6);
  });
  it('never makes a piece overlap another (random states and the scramble)', () => {
    const states = [play(generateScramble(model, mulberry32(5)).turns), play(generateScramble(model, mulberry32(6)).turns)];
    for (const st of states) expect(st.overlaps()).toEqual([]);
  }, 60000);
  it('would notice an overlap', () => {
    const st = DreidelState.solved(model);
    // Turn one cap 90 degrees about x without moving its neighbours: it now sits inside them.
    const i = model.pieces.findIndex((p) => p.kind === 'cap');
    const table = model.table;
    st.orient[i] = table.intern([1, 0, 0, 0, 0, -1, 0, 1, 0]);
    expect(st.overlaps().length).toBeGreaterThan(0);
  });
});
