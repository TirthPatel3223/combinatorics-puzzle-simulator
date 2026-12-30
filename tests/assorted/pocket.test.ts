/** The 2x2x2 shape mods of src/assorted/families/pocket.ts: what sets each of them apart. */
import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { HOME } from '../../src/assorted/bars';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { homeShare, scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State, invertTurn } from '../../src/assorted/state';
import { keysHint, turnKeys, turnLayout } from '../../src/assorted/ui/turns';
import { bend, gap } from '../../src/assorted/surface';
import { linedUp, outOfShape } from '../../src/discretepyraminx/bars';
import { type Vec3, cross, dot, length, sub } from '../../src/puzzle/vec';

const play = (model: Model, text: string, state = State.solved(model)): State | null => {
  for (const m of parseSequence(model, text)) {
    const turn = resolveMove(state, m);
    if (!turn || !state.canTurn(turn.grip)) return null;
    state.apply(turn);
  }
  return state;
};
const names = (model: Model, state: State) => state.free().map((g) => model.spec.grips[g].name);

describe('2x2x2 shape mods', () => {
  it.each(['qiyi-pyramorphix', 'mozhi-pyramorphinx', 'diansheng-galaxy-penrose-2x2', 'calvins-twisted-2x2', 'diansheng-galaxy-squished-2x2', 'diansheng-galaxy-barrel-2x2', 'diansheng-x2-cube', 'fangshi-limcube-2x2-transform-pyraminx', 'limcube-2x2-transform-rhombohedron-ii'] as AssortedId[])('%s loses its shape and never locks', (id) => {
    const model = new Model(specOf(id));
    const all = model.spec.grips.length;
    expect(State.solved(model).free()).toHaveLength(all);
    for (let seed = 0; seed < 4; seed++) {
      const state = State.solved(model);
      for (const t of scramble(model, seededRng(seed)).turns) state.apply(t);
      expect(state.free()).toHaveLength(all);
      expect(state.inShape()).toBe(false);
    }
  });
  it.each(['calvins-pyraminx-star-2x2', 'mefferts-pyrastar', 'mefferts-pyraminx-diamond'] as AssortedId[])('%s keeps its shape', (id) => {
    const model = new Model(specOf(id));
    const state = State.solved(model);
    for (const t of scramble(model, seededRng(3)).turns) state.apply(t);
    expect(state.inShape()).toBe(true);
    expect(state.isSolved()).toBe(false);
  });
  it('the barrel, the twisted cube and the X2 keep their shape while only the top turns', () => {
    for (const id of ['diansheng-galaxy-barrel-2x2', 'calvins-twisted-2x2', 'diansheng-x2-cube'] as AssortedId[]) {
      const model = new Model(specOf(id));
      expect(play(model, 'U')!.inShape(), id).toBe(true);
      expect(play(model, 'U')!.isSolved(), id).toBe(false);
      expect(play(model, id === 'diansheng-x2-cube' ? 'FR' : 'R')!.inShape(), id).toBe(false);
    }
  });
  it('the Pyraminx Diamond turns a tip and the four triangles round it, and never moves a tip', () => {
    const model = new Model(specOf('mefferts-pyraminx-diamond'));
    const state = State.solved(model);
    expect(model.spec.grips.map((_, g) => state.members(g).length)).toEqual([5, 5, 5, 5, 5, 5]);
    expect(play(model, "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'")!.isSolved()).toBe(true);
  });
  it('the Pyraminx Diamond: triangles level with the sides, and no grooves across the tips', async () => {
    const wasm = await Module();
    wasm.setup();
    const model = new Model(specOf('mefferts-pyraminx-diamond'));
    const { body } = model.spec;
    const level = (body[0].s as { d: number }).d;
    for (const f of body.filter((b) => !b.bare)) expect((f.s as { d: number }).d).toBeCloseTo(level, 9);
    const tip = model.pieces.find((p) => !p.inner)!;
    const built = buildPieces(wasm, model, [tip])[0];
    const under = built.indices.slice(built.stickersFrom);
    const plastic = built.indices.slice(0, built.stickersFrom);
    const at = (i: number) => [0, 1, 2].map((k) => built.positions[3 * i + k]) as unknown as Vec3;
    // Under every sticker the plastic is flat: as much of it lies in the side as the sticker covers, and more.
    const area = (list: Uint32Array, n: Vec3, from: number, to: number) => {
      let sum = 0;
      for (let i = 0; i < list.length; i += 3) {
        const [a, b, c] = [at(list[i]), at(list[i + 1]), at(list[i + 2])];
        if ([a, b, c].every((p) => dot(p, n) > from && dot(p, n) < to)) sum += length(cross(sub(b, a), sub(c, a))) / 2;
      }
      return sum;
    };
    for (const face of tip.faces) {
      const { n } = body[face].s as { n: Vec3 };
      expect(area(plastic, n, level - 1e-4, level + 1e-4)).toBeGreaterThan(area(under, n, level + 1e-3, level + 1e-2));
    }
    expect(built.faults).toBe(0);
  });
  it('the tips of the Rhombohedron III lock six corners until a half turns', () => {
    const model = new Model(specOf('limcube-rhombohedron-iii'));
    const own = (state: State) => names(model, state).filter((n) => n.length === 3);
    expect(own(State.solved(model))).toEqual(['UFR', 'DBL']);
    expect(own(play(model, 'U')!)).toEqual(['UFL', 'UBR', 'DFR', 'DBL']);
  });
  it('gives the round layers of the Transform Pyraminx number keys, as u and U are the same key', () => {
    const model = new Model(specOf('fangshi-limcube-2x2-transform-pyraminx'));
    const layout = turnLayout(model);
    const keys = turnKeys(model, layout, 0);
    expect(model.spec.grips[keys.get('KeyU')!].name).toBe('U');
    expect(model.spec.grips[keys.get('Digit1')!].name).toBe('u');
    expect(keys.size).toBe(12);
    expect(keysHint(model, layout)).toContain('turn the circles in the order of the buttons');
  });
  it('a rounded edge runs from one side into the other', () => {
    const s = bend([0, 1, 0], [0, 0, 1], 1);
    expect(gap(s, [0, 1, -0.5])).toBeCloseTo(0);
    expect(gap(s, [0, -0.5, 1])).toBeCloseTo(0);
    expect(gap(s, [0, Math.SQRT1_2, Math.SQRT1_2])).toBeCloseTo(0);
    expect(gap(s, [0, 1, 1])).toBeCloseTo(Math.SQRT2 - 1);
    expect(gap(s, [0, 0, 0])).toBeCloseTo(-1);
  });
});

describe('Frame Pyraminx', () => {
  const model = new Model(specOf('fangshi-limcube-2x2-frame-pyraminx'));
  const bars = model.bars!;
  it('starts with every edge free and the ball locked', () => {
    const state = State.solved(model);
    expect(bars.layout(state)).toEqual([...HOME]);
    expect(names(model, state)).toEqual(['u', 'd', 'f', 'b', 'r', 'l']);
  });
  it('lets a half of the ball go exactly when the four edges beside it lie along its axis', () => {
    const free = [0, 0, 0];
    for (let seed = 0; seed < 6; seed++) {
      const state = State.solved(model);
      for (const t of scramble(model, seededRng(seed)).turns) {
        model.spec.grips.forEach((g, i) => {
          if (g.middle) return;
          const axis = g.axis.findIndex((x) => Math.abs(x) > 0.5);
          expect(state.canTurn(i)).toBe(linedUp(axis)(bars.layout(state)));
          if (state.canTurn(i)) free[axis]++;
        });
        const { grip } = t;
        expect(state.canTurn(grip)).toBe(true);
        state.apply(t);
      }
      expect(outOfShape(bars.layout(state))).toBe(true);
    }
    expect(Math.min(...free)).toBeGreaterThan(3);
  });
  it('stops an edge that would run into another one, both when asked and in what is written', () => {
    let stopped = 0;
    const state = State.solved(model);
    for (const t of scramble(model, seededRng(11)).turns) {
      model.spec.grips.forEach((g, i) => {
        if (!g.middle) return;
        for (const steps of [1, -1, 2, -2]) {
          if (state.clears(i, steps)) continue;
          stopped++;
          expect(resolveMove(state, { grip: i, steps: Math.abs(steps), dir: steps > 0 ? -1 : 1 } as Parameters<typeof resolveMove>[1])).toBeNull();
        }
      });
      state.apply(t);
    }
    expect(stopped).toBeGreaterThan(10);
  });
  it('is mixed by its scramble: the halves of the frames part and leave their places', () => {
    let home = 0;
    for (let seed = 0; seed < 20; seed++) {
      const { turns } = scramble(model, seededRng(seed));
      const state = State.solved(model);
      for (const t of turns) state.apply(t);
      home += homeShare(state) / 20;
      for (const t of [...turns].reverse()) state.apply(invertTurn(model, t));
      expect(state.isSolved()).toBe(true);
    }
    expect(home).toBeLessThan(0.15);
  });
});
