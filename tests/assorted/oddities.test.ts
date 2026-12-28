import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { BASTINAZO, ODDITIES, TOWER, TREE, XO } from '../../src/assorted/families/oddities';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { dot, length } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const after = (id: AssortedId, text: string) => {
  const st = State.solved(modelOf(id));
  for (const m of parseSequence(modelOf(id), text)) expect(st.apply(resolveMove(st, m)!), `${id} ${text}`).toBe(true);
  return st;
};
const kernel = async () => {
  const wasm = await Module();
  wasm.setup();
  return wasm;
};
const build = async (id: AssortedId) => buildPieces(await kernel(), modelOf(id), modelOf(id).pieces);
const CUBES = ['mfjs-pandora-cube', 'super-triangle-cube-3x3', 'vk-3x3-sloping-frame-cube-2-solutions', 'grey-matter-3x3-bastinazo-cube', 'shengshou-phoenix-cube', 'mefferts-venus-cube'] as const;

describe('odd 3×3s', () => {
  it.each(CUBES)('%s turns as a 3×3', (id) => {
    const model = modelOf(id);
    expect(model.spec.grips).toHaveLength(9);
    // Every piece of a layer goes to the place of another one, and a commutator has the order it has on any 3x3.
    expect(after(id, "R U R' U' ".repeat(6)).isSolved()).toBe(true);
    for (let n = 1; n < 6; n++) expect(after(id, "R U R' U' ".repeat(n)).isSolved()).toBe(false);
    expect(after(id, 'M E S').isSolved()).toBe(false);
  });

  it('only the Super Triangle Cube shows that a centre has turned', () => {
    // Turns the upper centre by 180 degrees and nothing else.
    const spin = "R U R' U ".repeat(5);
    for (const id of CUBES) expect(after(id, spin).isSolved(), id).toBe(id !== 'super-triangle-cube-3x3');
  });

  it('the Phoenix Cube leaves its shape with a side layer and not with the top one', () => {
    expect(after('shengshou-phoenix-cube', 'U').inShape()).toBe(true);
    for (const m of ['R', 'F', 'L2']) expect(after('shengshou-phoenix-cube', m).inShape(), m).toBe(m === 'L2');
    const colors = modelOf('shengshou-phoenix-cube').pieces.map((p) => new Set(p.spots.map((s) => s.color)));
    // One colour a piece, by its layer.
    expect(colors.every((c) => c.size === 1)).toBe(true);
    expect([0, 1, 2].map((k) => colors.filter((c) => c.has(k)).length)).toEqual([9, 8, 9]);
  });

  // On four stickers of the Sloping Frame Cube the inner part has the colour of the outer one.
  it('every sticker is whole, and each piece has those its sides show', async () => {
    const parts: Partial<Record<AssortedId, number>> = { 'mfjs-pandora-cube': 54, 'super-triangle-cube-3x3': 108, 'vk-3x3-sloping-frame-cube-2-solutions': 6 + 2 * 48 - 4, 'grey-matter-3x3-bastinazo-cube': 108, 'mefferts-venus-cube': 54 };
    for (const [id, count] of Object.entries(parts) as [AssortedId, number][]) {
      const built = await build(id);
      let n = 0;
      for (const b of built) {
        expect(b.faults, id).toBe(0);
        const seen = new Set<string>();
        for (let i = b.stickersFrom; i < b.indices.length; i++) {
          const v = b.indices[i];
          // A sticker is told by the side it is on and its colour.
          const side = [0, 1, 2].map((k) => b.positions[3 * v + k]).reduce((best, x, k, p) => (Math.abs(x) > Math.abs(p[best]) ? k : best), 0);
          seen.add(`${side} ${b.paint[v]}`);
        }
        n += seen.size;
      }
      expect(n, id).toBe(count);
    }
  }, 60_000);

  it("the Bastinazo Cube's symbols keep inside their frames", () => {
    const { half, disc, square, diamond } = BASTINAZO;
    for (const size of [disc, square, diamond * Math.SQRT2]) expect(size).toBeLessThan(half - 0.05);
    const ink = modelOf('grey-matter-3x3-bastinazo-cube').spec.ink!;
    expect(ink.filter((c) => c.level === 1)).toHaveLength(54);
    expect(INK).toBeGreaterThan(ink.length);
  });
});

describe('Lee Pyramid Pentahedron Tower', () => {
  const id = 'lee-pyramid-pentahedron-tower-3x3';
  it('is a Skewb: 8 corners and 6 middles, four cuts at the angles of a cube’s diagonals', () => {
    const model = modelOf(id);
    const { cuts, grips } = model.spec;
    expect(cuts).toHaveLength(4);
    const axes = grips.map((g) => g.axis);
    for (const a of axes) for (const b of axes) expect([1, 1 / 3]).toContainEqual(expect.closeTo(Math.abs(dot(a, b)), 6));
    expect(grips.every((_, g) => State.solved(model).members(g).length === 7)).toBe(true);
    expect(after(id, 'UF3').isSolved()).toBe(true);
    // The two halves of one cut turn against each other: together they only turn the whole.
    expect(after(id, "UF DB'").isSolved()).toBe(true);
    expect(TOWER.height).toBeGreaterThan(2);
  });
  it('changes its shape', () => {
    for (const m of ['UF', 'UR', 'DB']) expect(after(id, m).inShape(), m).toBe(false);
  });
});

describe('Z Christmas Tree', () => {
  const id = 'z-christmas-tree-3x2x1';
  it('has few states, and a scramble never ends in its shape', () => {
    const model = modelOf(id);
    const key = (s: State) => model.pieces.map((_, i) => s.orientation(i)).join();
    const seen = new Map([[key(State.solved(model)), State.solved(model)]]);
    for (const s of seen.values()) {
      for (const g of [0, 1, 2, 3, 4]) {
        const t = s.clone();
        expect(t.apply(t.step(g, 1))).toBe(true);
        if (!seen.has(key(t))) seen.set(key(t), t);
      }
    }
    const solved = [...seen.values()].filter((s) => s.isSolved()).length;
    // 1x2x3: 192 ways to hold and mix it, told apart up to how it lies in the hand.
    expect([seen.size, solved]).toEqual([192, 4]);
    for (let seed = 1; seed <= 60; seed++) {
      const st = State.solved(model);
      for (const t of scramble(model, seededRng(seed)).turns) expect(st.apply(t)).toBe(true);
      expect(st.inShape()).toBe(false);
    }
  });
  it('has a trunk, and a ring on the right half alone', async () => {
    const built = await build(id);
    const model = modelOf(id);
    const top = (i: number) => Math.max(...Array.from({ length: built[i].positions.length / 3 }, (_, k) => built[i].positions[3 * k + 1]));
    const bottom = (i: number) => Math.min(...Array.from({ length: built[i].positions.length / 3 }, (_, k) => built[i].positions[3 * k + 1]));
    const at = (x: number, y: number) => model.pieces.findIndex((p) => p.center[0] * x > 0 && (y > 0 ? p.center[1] > 0.4 : p.center[1] < -0.4));
    expect(top(at(1, 1))).toBeGreaterThan(TREE.tiers[0][2] + 0.1);
    expect(top(at(-1, 1))).toBeLessThan(TREE.tiers[0][2] + 0.01);
    for (const x of [1, -1]) expect(bottom(at(x, -1))).toBeCloseTo(TREE.trunk[1], 2);
  });
});

describe('LimCube Hollow XO Cube', () => {
  const id = 'limcube-hollow-xo-cube';
  it('turns twelve parts inside a cube that stays', async () => {
    const model = modelOf(id);
    const shell = model.pieces.findIndex((p) => !p.inner);
    const st = State.solved(model);
    for (let g = 0; g < model.spec.grips.length; g++) {
      const own = st.members(g).filter((i) => !model.pieces[i].hidden);
      expect(own).toHaveLength(3);
      expect(own).not.toContain(shell);
    }
    const built = await build(id);
    model.pieces.forEach((p, i) => {
      if (!p.inner) return;
      for (let k = 0; k < built[i].positions.length; k += 3) expect(length([built[i].positions[k], built[i].positions[k + 1], built[i].positions[k + 2]])).toBeLessThan(XO.hollow);
    });
  });
  it('is a Dino Cube: a turn has order three, two that share a part order five', () => {
    expect(after(id, 'UFR3').isSolved()).toBe(true);
    expect(after(id, 'UFR UFL '.repeat(5)).isSolved()).toBe(true);
    expect(after(id, 'UFR UFL '.repeat(4)).isSolved()).toBe(false);
    expect(after(id, "UFR DBL UFR' DBL'").isSolved()).toBe(true);
  });
});

it('every colour of the family is used', () => {
  for (const id of Object.keys(ODDITIES) as AssortedId[]) {
    const model = modelOf(id);
    const used = new Set(model.pieces.flatMap((p) => p.spots.map((s) => s.color)));
    const own = new Set([...(model.spec.ink ?? []).flatMap((c) => (c.color === undefined ? [] : [c.color])), ...(model.spec.ink || model.spec.dye ? [] : model.spec.body.filter((f) => !f.bare).map((f) => f.color))]);
    for (const c of own) expect(used.has(c), `${id} ${c}`).toBe(true);
  }
});
