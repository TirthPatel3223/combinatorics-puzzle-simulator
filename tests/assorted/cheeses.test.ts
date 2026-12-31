import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { type Model, modelOf } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { readyPieces } from '../ready';

const model = (id: AssortedId) => modelOf(specOf(id));
const after = (m: Model, text: string) => {
  const st = State.solved(m);
  for (const move of parseSequence(m, text)) expect(st.apply(resolveMove(st, move)!)).toBe(true);
  return st;
};

describe('cheeses, the star and the magic wheel', () => {
  it.each([
    ['kanyon-square-honeycomb', { U: 6, D: 6, F: 6, R: 6, B: 6 }],
    ['lefun-2-layered-cheese-puzzle', { U: 6, D: 6, F: 6, R: 6, B: 6 }],
    ['ayi-3-layered-cheese-puzzle', { U: 6, E: 6, D: 6, F: 9, R: 9, B: 9 }],
    ['diansheng-2-layer-super-square-star', { U: 6, D: 6, '/': 7 }],
    // A half of the cube: four corners, its own wheel and half of four others.
    ['diansheng-galaxy-2x2-magic-wheel', { U: 16, F: 16, R: 16, wU: 4, wF: 4, wR: 4 }],
  ] as const)('%s: every turn takes the right number of pieces', (id, wanted) => {
    const m = model(id);
    const st = State.solved(m);
    for (const [name, n] of Object.entries(wanted)) expect(st.members(m.gripNamed(name)), name).toHaveLength(n);
  });

  it('the honeycomb leaves its shape, the drums and the star keep theirs', () => {
    expect(after(model('kanyon-square-honeycomb'), 'U').inShape()).toBe(false);
    expect(after(model('kanyon-square-honeycomb'), 'U2 F').isSolved()).toBe(false);
    // Half a turn of both layers is a turn of the whole box.
    expect(after(model('kanyon-square-honeycomb'), "U3 D3").isSolved()).toBe(true);
    // Both rings the same way round is a turn of the whole star; the disc shows no colours of its own.
    expect(after(model('diansheng-2-layer-super-square-star'), "U D'").isSolved()).toBe(true);
    expect(after(model('diansheng-2-layer-super-square-star'), 'U D').isSolved()).toBe(false);
  });

  it('two half turns undo each other, and a turned wheel shows nothing', () => {
    for (const [id, text] of [['diansheng-2-layer-super-square-star', '/ /'], ['lefun-2-layered-cheese-puzzle', 'F F R R B B'], ['diansheng-galaxy-2x2-magic-wheel', 'wU wF2']] as const) expect(after(model(id), text).isSolved(), id).toBe(true);
    expect(after(model('diansheng-galaxy-2x2-magic-wheel'), "R wU R'").isSolved()).toBe(false);
  });

  it.each(['kanyon-square-honeycomb', 'lefun-2-layered-cheese-puzzle', 'diansheng-galaxy-2x2-magic-wheel'] as const)('%s: its pieces have their own colours all the way through', async (id) => {
    const m = model(id);
    (await readyPieces(m, (wasm) => buildPieces(wasm, m, m.pieces))).forEach((b, i) => {
      const own = new Set(m.pieces[i].spots.map((s) => m.spec.colors[s.color]));
      const shown = new Set(Array.from(b.paint, (f) => (f < 0 ? 'plastic' : f >= INK ? m.spec.colors[f - INK] : m.spec.colors[m.spec.body[f].color])));
      expect([...shown].sort()).toEqual([...own].sort());
    });
  });
});
