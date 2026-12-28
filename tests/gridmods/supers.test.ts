import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { BAND, CORE, STAR_HEIGHT, SUPERS } from '../../src/gridmods/supers';
import { dot } from '../../src/puzzle/vec';
import { checkBodies } from './bodies';

const IDS = Object.keys(SUPERS) as GridModId[];
const models = new Map(IDS.map((id) => [id, new Model(specOf(id))]));
const modelOf = (id: GridModId) => models.get(id)!;
const after = (id: GridModId, text: string) => {
  const s = State.solved(modelOf(id));
  for (const t of parseTurns(modelOf(id), text)) expect(s.apply(t), text).toBe(true);
  return s;
};
checkBodies(IDS);

describe.each(IDS)('%s', (id) => {
  const model = modelOf(id);
  const { grips } = model.spec;

  it('is a 3×3: 26 pieces, eight or nine in a layer', () => {
    expect(model.pieces).toHaveLength(26);
    expect(grips.map((g) => g.name).sort()).toEqual(['B', 'D', 'E', 'F', 'L', 'M', 'R', 'S', 'U']);
    const s = State.solved(model);
    grips.forEach((g, i) => expect(s.members(i), g.name).toHaveLength('MES'.includes(g.name) ? 8 : 9));
    expect(after(id, "(R U R' U')6").isSolved()).toBe(true);
    expect(after(id, "(R U R' U')3").isSolved()).toBe(false);
  });

  it('never blocks, so random turns are a proper scramble: every layer is free after each move', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        expect(s.apply(t)).toBe(true);
        for (let g = 0; g < grips.length; g++) expect(s.canTurn(g)).toBe(true);
      }
      expect(s.isSolved()).toBe(false);
      expect(s.inShape()).toBe(false);
    }
  });

  it('is scrambled so that every piece gets everywhere: none stays home more often than chance', () => {
    const runs = 400;
    const home = model.pieces.map(() => 0);
    for (let seed = 1; seed <= runs; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(1000 + seed))) s.apply(t);
      model.pieces.forEach((_, p) => (home[p] += s.matrix(p).every((v, i) => Math.abs(v - (i % 4 ? 0 : 1)) < 1e-6) ? 1 : 0));
    }
    // The whole puzzle may be held in 24 ways, so also a centre is home one time in 24.
    for (const h of home) expect(h / runs).toBeLessThan(0.1);
  });

  it('changes its shape by a turn of a side and gets it back', () => {
    for (const side of ['R', 'F']) {
      expect(after(id, side).inShape(), side).toBe(false);
      expect(after(id, `${side} ${side}'`).isSolved()).toBe(true);
    }
  });
});

it('Super Fisher: a quarter turn of any outer layer breaks the shape, as no axis is one of the cube', () => {
  for (const side of ['U', 'D', 'L', 'R', 'F', 'B']) expect(after('super-fisher-3x3-cube', side).inShape(), side).toBe(false);
});

it('Super Fisher: the axes stand at right angles, one level and two at 45° to the ground', () => {
  const { axes } = specOf('super-fisher-3x3-cube');
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) expect(dot(axes[a], axes[b])).toBeCloseTo(0, 9);
  expect(axes.map((a) => Math.abs(a[1])).sort()).toEqual([0, Math.SQRT1_2, Math.SQRT1_2].map((v) => expect.closeTo(v, 9)));
});

it('the sticker counts', () => {
  expect(IDS.map((id) => modelOf(id).stickerCount)).toEqual([54, 54, 54, 66]);
});

describe('supercube stickers', () => {
  const [one, two, star] = ['calvins-lite-super-fisher-cube-v1', 'calvins-lite-super-fisher-cube-v2', 'calvins-lite-super-star-cube'] as const;
  /** Turns the middle pieces of the front and the right side upside down, and nothing else. Found by search on this engine. */
  const FLIP = "[E' L2 E L' E' L E, R2]";

  it('Type 1 shows a flipped piece in the middle of a side, Type 2 does not', () => {
    const moved = (id: GridModId) => {
      const s = after(id, FLIP);
      return modelOf(id).pieces.filter((_, p) => s.turnOf(p) !== State.solved(modelOf(id)).turnOf(p));
    };
    for (const id of [one, two]) {
      expect(moved(id)).toHaveLength(2);
      for (const p of moved(id)) expect(p.block.lo.filter(Number.isFinite).length + p.block.hi.filter(Number.isFinite).length).toBe(4);
    }
    expect(after(one, FLIP).inShape()).toBe(true);
    expect(after(one, FLIP).isSolved()).toBe(false);
    expect(after(two, FLIP).isSolved()).toBe(true);
  });

  it('none of them shows how the plain middle of the top stands', () => {
    for (const id of [one, two, star]) expect(after(id, "(R U R' U)5").isSolved(), id).toBe(true);
  });

  it('the bands have the colours of the sides they lie along', () => {
    for (const id of [one, two, star]) {
      const { bodies } = specOf(id);
      const main = bodies[0].faces;
      // The colour of a band next to a side is that of the side: a spot just inside the edge of the top.
      for (const [x, z, color] of [[0.97, 0.6, 0], [-0.97, 0.6, 1], [0.6, 0.97, 4], [0.6, -0.97, 5], [0.6, 0.6, 2]] as const) {
        const y = id === star ? STAR_HEIGHT : 1;
        const hit = main.filter((f) => f.s.kind === 'plane' && Math.abs(dot(f.s.n, [x, y, z]) - f.s.d) < 1e-9 && (f.only ?? []).every((o) => o.kind === 'plane' && dot(o.n, [x, y, z]) < o.d));
        expect(hit.map((f) => f.color), `${id} ${x} ${z}`).toEqual([color]);
      }
    }
  });
});

it('the sizes of the photos', () => {
  expect([CORE, BAND, STAR_HEIGHT]).toEqual([0.344, 0.13, 1.065]);
});
