import { describe, expect, it } from 'vitest';
import { createNotation } from '../../src/sunfamily/notation';
import { SHAPES, shapeKind } from '../../src/sunfamily/pieces';
import { HEAVENS_EYES } from '../../src/sunfamily/specs/heavens-eyes';
import { type Move, SunState, createModel } from '../../src/sunfamily/state';

const model = createModel(HEAVENS_EYES);
const names = HEAVENS_EYES.faces.map((f) => f.name);
const { parseSequence } = createNotation(names);
const run = (text: string, s = SunState.solved(model)) => {
  for (const m of parseSequence(text)) expect(s.apply(m), text).not.toBeNull();
  return s;
};

describe("MF8 Heaven's Eyes", () => {
  it('has 24 edges and 32 corners, 24 of them in six hollow pyramids', () => {
    const count = (kind: string) => model.pieces.filter((p) => shapeKind(p.shape) === kind).length;
    expect([count('edge'), count('corner')]).toEqual([24, 32]);
    expect(model.pieces.filter((p) => p.cluster >= 0)).toHaveLength(24);
    expect([model.pieceCount, model.stickerCount]).toEqual([308, 396]);
  });

  it('is a rhombic dodecahedron: four neighbours, and the same misfit of 0.74° everywhere', () => {
    for (const f of model.geometry.faces) {
      const slots = f.neighbours.map((n) => n.slot);
      const gaps = slots.map((s, i) => (slots[(i + 1) % 4] - s + 10) % 10);
      expect(gaps[0]).toBe(gaps[2]);
      expect([...gaps].sort()).toEqual([2, 2, 3, 3]);
      for (const n of f.neighbours) expect(Math.abs(n.fudge)).toBeCloseTo(0.736, 2);
    }
  });

  it('keeps its outline only under a half turn', () => {
    names.forEach((_, face) => {
      for (let k = 1; k <= 5; k++) {
        const s = SunState.solved(model);
        s.apply({ face, k });
        expect(s.inShape(), `${names[face]} ${k}`).toBe(k === 5);
      }
    });
  });

  it('is a Megaminx around a three-face corner: the commutator of two neighbours has order 6', () => {
    const s = run("(UR UF UR' UF')6");
    expect(s.isSolved()).toBe(true);
    expect(run("(UR UF UR' UF')5").isSolved()).toBe(false);
  });

  it('jams a face behind two half steps, and frees it again', () => {
    const s = run('UR+ UF+');
    expect(s.canTurn(names.indexOf('UR'))).toBe(false);
    expect(s.apply({ face: names.indexOf('UR'), k: 1 })).toBeNull();
    run('UF-', s);
    expect(s.canTurn(names.indexOf('UR'))).toBe(true);
  });

  it('holds 31 stickers on every face, of one colour when solved', () => {
    const s = SunState.solved(model);
    expect(s.wrongStickers()).toBe(0);
    names.forEach((_, f) => {
      const flush = s.checkTurn(f).moving.filter((i) => SHAPES[model.pieces[i].shape].kind !== 'hidden' && model.pieces[i].colors.includes(f) && !(model.pieces[i].cluster >= 0 && model.pieces[i].colors.length < 3));
      expect(flush.length).toBeGreaterThanOrEqual(31);
    });
  });

  it('reaches the deep petals only through a half step', () => {
    const deep = model.pieces.flatMap((p, i) => (SHAPES[p.shape].name === 'sliver-deep' ? [i] : []));
    const off = (s: SunState) => deep.filter((i) => !s.stickersRight(i)[0]).length;
    let state = 1;
    const rand = () => (state = (state * 48271) % 2147483647) / 2147483647;
    const s = SunState.solved(model);
    for (let i = 0; i < 200; i++) {
      const free = s.freeFaces();
      const m: Move = { face: free[Math.floor(rand() * free.length)], k: 5 };
      s.apply(m);
    }
    expect(off(s)).toBe(0);
    expect(off(run('UR+ UF UR-'))).toBeGreaterThan(0);
  });
});
