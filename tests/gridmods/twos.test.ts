import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { gap, normalAt, outline, polygonOf, reach } from '../../src/gridmods/surface';
import { TWOS } from '../../src/gridmods/twos';
import { type Vec3, dot } from '../../src/puzzle/vec';

const IDS = Object.keys(TWOS) as GridModId[];
/** The ghosts whose halves stand askew, and the turn that lines them up. */
const ASKEW: Partial<Record<GridModId, number>> = {
  'fangshi-limcube-2x2-ghost-cube-v1': 45,
  'limcube-2x2-ghost-cube': 22.5,
  'lee-ghost-fisher-2x2': 49.6 - 90,
  'lee-ghost-windmill-2x2': 38.3,
  'calvins-ghost-heart-2x2': 30,
};

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { spec } = model;

  it('is one corner in each of the eight places', () => {
    expect(model.pieces).toHaveLength(8);
    const state = State.solved(model);
    for (const n of spec.lead) for (const t of parseTurns(model, n)) expect(state.apply(t)).toBe(true);
    const plain = spec.grips.flatMap((g, i) => (g.odd ? [] : [i]));
    expect(plain).toHaveLength(6);
    for (const g of plain) expect(state.members(g)).toHaveLength(4);
    const where = model.pieces.map((_, p) => plain.map((g) => state.side(g, p)).join());
    expect(new Set(where).size).toBe(8);
  });

  it('opens only by the turn that lines its halves up, where they stand askew', () => {
    const angle = ASKEW[id];
    expect(spec.lead).toHaveLength(angle === undefined ? 0 : 1);
    const odd = spec.grips.filter((g) => g.odd);
    expect(odd).toHaveLength(angle === undefined ? 0 : 1);
    if (angle === undefined) return;
    expect(odd[0].degrees).toBeCloseTo(Math.abs(angle), 6);
    const start = State.solved(model);
    const free = spec.grips.filter((_, i) => start.canTurn(i));
    expect(new Set(free.map((g) => g.k))).toEqual(new Set([spec.main]));
    for (let seed = 1; seed <= 20; seed++) {
      const turns = scramble(model, mulberry32(seed));
      expect(formatTurn(model, turns[0])).toBe(spec.lead[0]);
      expect(turns.slice(1).some((t) => spec.grips[t.grip].odd)).toBe(false);
    }
  });

  it('never turns the same axis twice in a row in a scramble: with two layers that is one turn', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const axes = scramble(model, mulberry32(seed)).map((t) => spec.grips[t.grip].k);
      expect(axes).toHaveLength(20 + spec.lead.length);
      axes.forEach((k, i) => expect(i > 0 && k === axes[i - 1]).toBe(false));
    }
  });

  it('knows itself solved however it is held', () => {
    const state = State.solved(model);
    const g = spec.grips.findIndex((x) => x.k === spec.main && !x.odd);
    const back = spec.grips.findIndex((x, i) => i !== g && x.k === spec.main && !x.odd);
    state.apply({ grip: g, steps: 1 });
    expect(state.isSolved()).toBe(false);
    state.apply({ grip: back, steps: -1 });
    expect(state.isSolved()).toBe(true);
  });

  it('draws every piece where the model has it', async () => {
    const wasm = await Module();
    wasm.setup();
    let i = 0;
    for (const b of pieceBuilder(wasm, model, model.pieces)) {
      const { hull } = model.pieces[i++];
      for (const a of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]] as Vec3[]) {
        let most = -Infinity;
        for (let k = 0; k < b.positions.length; k += 3) most = Math.max(most, a[0] * b.positions[k] + a[1] * b.positions[k + 1] + a[2] * b.positions[k + 2]);
        const own = Math.max(...hull.map((p) => dot(a, p)));
        expect(most - own, `piece ${i - 1} towards ${a}`).toBeLessThan(0.02);
        // Rounding takes something off a sharp tip.
        expect(own - most, `piece ${i - 1} towards ${a}`).toBeLessThan(0.16);
      }
    }
  });
});

it('an outline is smooth, the same left and right, and has a distance', () => {
  const s = outline([[0, 0.5], [40, 1], [90, 0.9], [140, 0.7], [180, 0.9]]);
  if (s.kind !== 'outline') throw new Error();
  for (let a = -3; a <= 3; a += 0.1) {
    const [r, slope] = reach(s, a);
    expect(reach(s, -a)[0]).toBeCloseTo(r, 9);
    expect((reach(s, a + 1e-5)[0] - reach(s, a - 1e-5)[0]) / 2e-5).toBeCloseTo(slope, 3);
  }
  for (const [x, y] of polygonOf(s, 90)) {
    const p: Vec3 = [x, y, 0.3];
    expect(gap(s, p)).toBeCloseTo(0, 9);
    const n = normalAt(s, p);
    expect(gap(s, [x + 1e-4 * n[0], y + 1e-4 * n[1], 0.3])).toBeCloseTo(1e-4, 5);
  }
});
