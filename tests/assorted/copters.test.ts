/** What the copters, Morphos and heart cubes have that no family before them had. */
import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { type Model, modelOf as storedModelOf } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { halvesOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { gap } from '../../src/assorted/surface';

const models = new Map<AssortedId, Model>();
const modelOf = (id: AssortedId) => models.get(id) ?? models.set(id, storedModelOf(specOf(id))).get(id)!;
const after = (id: AssortedId, text: string) => {
  const model = modelOf(id);
  const st = State.solved(model);
  for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
  return st;
};
const stops = (id: AssortedId, name: string) => {
  const model = modelOf(id);
  return State.solved(model).stops(model.gripNamed(name), 1).map((s) => Math.round((s.angle * 1800) / Math.PI) / 10).filter((a) => a <= 180);
};

const SEARCHED: readonly AssortedId[] = [
  'z-helicopter-cube', 'z-corner-cut-helicopter-cube', 'mf8-3x3-curvy-copter', 'mf8-curvy-copter-iii', 'manish-cubo-copter-plus', 'manish-hexacopter', 'lanlan-clover-octahedron-cube',
  'fangshi-limcube-morpho-deidamia', 'fangshi-limcube-morpho-helena', 'fangshi-limcube-morpho-marinita', 'fangshi-limcube-morpho-helenor-octavia',
];

describe('copters and Morphos', () => {
  it.each(SEARCHED.map((id) => [id] as const))('the algorithms of %s are legal, keep the shape and move pieces', (id) => {
    const { algorithms } = modelOf(id).spec;
    expect(algorithms!.length).toBeGreaterThan(0);
    for (const text of algorithms!) {
      const st = after(id, text);
      expect(st.inShape(), text).toBe(true);
      expect(st.isSolved(), text).toBe(false);
    }
  });

  it.each([['manish-cubo-copter-plus'], ['fangshi-limcube-morpho-helena']] as const)('takes the split pieces of %s apart', (id) => {
    const model = modelOf(id);
    const halves = halvesOf(model);
    expect(halves).toHaveLength(24);
    const parted = model.spec.algorithms!.map((text) => {
      const st = after(id, text);
      return halves.filter(([a, b]) => st.orientation(a) !== st.orientation(b)).length;
    });
    expect(Math.max(...parted)).toBeGreaterThan(1);
  });

  it('stops the edges where the cuts line up', () => {
    expect(stops('mf8-curvy-copter-iii', 'UF')).toEqual([70.5, 109.5, 180]);
    expect(stops('fangshi-limcube-morpho-helena', 'UF')).toEqual([35.3, 70.5, 109.5, 144.7, 180]);
    expect(stops('fangshi-limcube-morpho-marinita', 'UF')).toEqual([54.7, 70.5, 109.5, 125.3, 180]);
    expect(stops('lanlan-clover-octahedron-cube', 'uF')).toEqual([96.4, 131.8]);
  });

  it('never moves the base of the Curvy Chop', () => {
    const model = modelOf('smaz-2x2-curvy-chop-cube');
    const base = model.pieces.findIndex((p) => p.faces.length === 5);
    expect(model.pieces[base].faces).toEqual([1, 2, 3, 4, 5]);
    const solved = State.solved(model);
    for (let g = 0; g < 4; g++) expect(solved.members(g)).not.toContain(base);
  });

  it('carries a middle layer of the Gear Honey Copter along at half the angle', () => {
    const model = modelOf('lanlan-gear-honey-copter');
    const solved = State.solved(model);
    const g = model.spec.grips.findIndex((x) => x.drags);
    const { ratio } = model.spec.grips[g].drags!;
    expect(ratio).toBeCloseTo(0.5, 6);
    const st = solved.clone();
    st.apply(st.step(g, 1));
    const moved = model.pieces.filter((_, i) => st.orientation(i) !== solved.orientation(i)).length;
    expect(moved).toBeGreaterThan(solved.members(g).length);
  });

  it('cuts the petals of the Morphos so that they end in the corners of the cube', () => {
    const { cuts } = modelOf('fangshi-limcube-morpho-deidamia').spec;
    const cones = cuts.filter((c) => c.s.kind === 'lathe');
    expect(cones).toHaveLength(12);
    // Every corner lies on the cones of its three edges and outside the layers of the others.
    expect(cones.filter((c) => Math.abs(gap(c.s, [1, 1, 1])) < 1e-6)).toHaveLength(3);
    expect(cones.filter((c) => gap(c.s, [1, 1, 1]) > 1e-6)).toHaveLength(0);
  });

  it.each([['yuxin-corner-helicopter-2x2'], ['fangshi-limcube-morpho-marinita'], ['limcube-circle-pyramorphix-ii']] as const)('shows no black inside of the stickerless %s', async (id) => {
    const wasm = await Module();
    wasm.setup();
    const model = modelOf(id);
    // One piece of every sort.
    const some = [...new Map(model.pieces.map((p) => [`${p.faces.length}${p.hidden}`, p])).values()];
    for (const b of buildPieces(wasm, model, some)) expect(b.paint.every((c) => c >= 0)).toBe(true);
  });
});
