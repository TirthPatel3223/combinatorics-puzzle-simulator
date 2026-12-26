import { describe, expect, it } from 'vitest';
import { DODECA_IDS, type DodecaId } from '../../src/dodeca/ids';
import { measure } from '../../src/dodeca/mixing';
import { dodecaModel } from '../../src/dodeca/model';
import { notate, resolveAlgorithm, resolveTurn } from '../../src/dodeca/notation';
import { algorithmsOf, generateScramble } from '../../src/dodeca/scramble';
import { DodecaState, invertTurn, spotsOf } from '../../src/dodeca/state';

const deg = (r: number) => (r * 180) / Math.PI;
/** Pieces that show colour, coloured areas, turning parts, and the angles one of them stops at. */
const FACTS: Record<DodecaId, readonly [number, number, number, readonly number[]]> = {
  'pyraminx-crystal': [50, 120, 12, [72, 144]],
  'mf8-starminx-1': [62, 132, 20, [120]],
  'mf8-starminx-2': [102, 132, 12, [72, 144]],
  'mf8-curvy-starminx': [122, 192, 12, [72, 144]],
  'evgeniy-curvy-megaminx': [62, 132, 12, [72, 144]],
  'meilong-rediminx': [62, 132, 20, [120]],
  'mf8-bauhinia-rex-dodecahedron': [162, 192, 20, [44.48, 75.52, 120, 164.48]],
  'mf8-bauhinia-ball': [182, 252, 20, [44.48, 75.52, 120, 164.48]],
  'mf8-helicopter-dodecahedron': [122, 192, 30, [63.43, 116.57, 180]],
  'mf8-helicopter-ball': [74, 102, 12, [70.53, 109.47, 180]],
  'yuxin-petal-dodecahedron': [122, 192, 30, [41.81, 63.43, 116.57, 138.19, 180]],
  'verypuzzle-clover-dodecahedron': [182, 312, 60, [60.96, 149.52]],
  'andromeda-dodecahedron': [302, 492, 60, [61.86, 112.55, 123.73, 174.41]],
  'andromeda-dodecahedron-plus': [362, 552, 60, [61.86, 112.55, 123.73, 174.41]],
  'lanlan-12-axis-dodecahedron': [68, 180, 12, [70.53, 109.47, 180]],
  hanoiminx: [38, 80, 8, [120]],
  'void-hanoiminx': [34, 76, 8, [120]],
  'mf8-constrained-megaminx': [62, 132, 12, [72, 144]],
  'aj-split-megaminx': [112, 202, 36, [72, 144]],
  'mf8-multi-dodecahedron': [184, 324, 18, [72, 144]],
  'mf8-skewby-multi-dodecahedron': [82, 192, 6, [72, 144]],
};

describe.each(DODECA_IDS)('%s', (id) => {
  const model = dodecaModel(id);
  const [seen, areas, parts, stops] = FACTS[id];

  it('has the right pieces, turning parts and stops', () => {
    expect(model.pieces.slice(0, model.surface).filter((p) => model.kinds[p.kind].faces.length)).toHaveLength(seen);
    expect(spotsOf(model).flat()).toHaveLength(areas);
    expect(model.grips).toHaveLength(parts);
    const s = DodecaState.solved(model);
    expect(s.isSolved()).toBe(true);
    const angles = s.stops(0, 1).map((t) => deg(t.angle));
    expect(angles).toHaveLength(stops.length);
    angles.forEach((a, i) => expect(a).toBeCloseTo(stops[i], 1));
    // The same the other way round.
    expect(s.stops(0, -1).map((t) => -deg(t.angle)).map((a) => a.toFixed(2)).sort()).toEqual(angles.map((a) => a.toFixed(2)).sort());
  });

  it('scrambles with legal turns only, mixes, and comes back when they are undone', () => {
    const { turns } = generateScramble(model, 11);
    const at = DodecaState.solved(model);
    turns.forEach((t, i) => {
      // What is listed is what is played.
      const r = resolveTurn(at, notate(model, t.label)!);
      if (!r.ok) throw new Error(`move ${i + 1}, ${t.label}: ${r.reason}`);
      expect(Math.abs(Math.sin((r.turn.angle - t.angle) / 2))).toBeLessThan(1e-4);
      expect(at.apply(t).ok).toBe(true);
    });
    expect(at.isSolved()).toBe(false);
    const mix = measure(at);
    expect(mix.together).toBeLessThan(0.35);
    if (model.spec.jumbles) expect(mix.chunk).toBeLessThan(0.7);
    for (const t of [...turns].reverse()) expect(at.apply(invertTurn(t)).ok).toBe(true);
    expect(at.isSolved()).toBe(true);
    expect([...at.orients].every((o, i) => o === 0 || i >= model.surface)).toBe(true);
  });

  it('has algorithms that end in shape with pieces moved', () => {
    for (const list of algorithmsOf(model)) {
      const at = DodecaState.solved(model);
      list.forEach((t) => at.apply(t));
      expect(at.protruding()).toBe(0);
      expect(at.isSolved()).toBe(false);
    }
  });

  it('reads its own example', () => {
    expect(resolveAlgorithm(DodecaState.solved(model), model.spec.example).error).toBeNull();
    expect(resolveAlgorithm(DodecaState.solved(model), 'nonsense').error).not.toBeNull();
  });
});

describe('puzzles with rules of their own', () => {
  it('Constrained Megaminx: a face stops one step either side of home', () => {
    const model = dodecaModel('mf8-constrained-megaminx');
    const at = DodecaState.solved(model);
    expect(at.apply(at.stepTurn(0, 1)).ok).toBe(true);
    expect(at.within(at.stepTurn(0, 1))).toBe(false);
    expect(at.apply(at.stepTurn(0, 1)).ok).toBe(false);
    expect(at.apply(at.stepTurn(0, -2)).ok).toBe(true);
    expect(at.position(0)).toBe(-1);
    expect(resolveAlgorithm(at, "U'").error).toContain('stop');
  });

  it('AJ Split Megaminx: half layers are blocked when solved, and a scramble turns many of them', () => {
    const model = dodecaModel('aj-split-megaminx');
    const at = DodecaState.solved(model);
    const half = model.grips.filter((g) => g.rare);
    expect(half).toHaveLength(24);
    expect(half.some((g) => at.canTurn(g.index))).toBe(false);
    const { turns } = generateScramble(model, 2);
    expect(turns.filter((t) => model.grips[t.grip].rare).length).toBeGreaterThan(8);
  });

  it('jumbling blocks the turns whose cuts are crossed', () => {
    for (const id of ['mf8-helicopter-dodecahedron', 'verypuzzle-clover-dodecahedron', 'andromeda-dodecahedron'] as const) {
      const at = DodecaState.solved(dodecaModel(id));
      expect(at.apply(at.stops(0, 1)[0]).ok).toBe(true);
      expect(at.freeGrips().length).toBeLessThan(at.model.grips.length);
      expect(at.protruding()).toBeGreaterThan(0);
    }
  });
});
