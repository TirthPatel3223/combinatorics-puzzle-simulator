import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { type Vec3, dot, mat3Vec, normalize } from '../../src/puzzle/vec';

const modelOf = (id: GridModId) => new Model(specOf(id));
/** Which way the upright cuts of each layer look (degrees from the front, mod 90), from the bottom layer up. */
const LAYERS = {
  'calvins-fisher-wall-cube-i': [45, 0, 45],
  'calvins-fisher-wall-cube-ii': [0, 45, 0],
  'calvins-fisher-wall-cube-iii': [45, 60, 45],
  'calvins-windmill-wall-cube-i': [60, 0, 60],
  'calvins-windmill-wall-cube-ii': [0, 60, 0],
  'calvins-windmill-wall-cube-iii': [60, 45, 60],
} as const;
const WALLS = Object.keys(LAYERS) as (keyof typeof LAYERS)[];

describe.each(WALLS)('%s', (id) => {
  const model = modelOf(id);
  const { spec } = model;
  const free = (s: State) => [...s.free()].filter((g) => !spec.grips[g].odd).map((g) => spec.grips[g].name);

  it('has the layers of its two puzzles', () => {
    for (const p of model.pieces) {
      const layer = [-1, 0, 1].findIndex((y) => (y < 0 ? !Number.isFinite(p.block.lo[1]) : y > 0 ? !Number.isFinite(p.block.hi[1]) : Number.isFinite(p.block.lo[1] + p.block.hi[1])));
      const a = (Math.atan2(spec.axes[2][0], spec.axes[2][2]) * 180) / Math.PI + (p.block.turn ?? 0);
      expect(Math.round((((a % 90) + 90) % 90) * 10) / 10 % 90).toBe(LAYERS[id][layer]);
    }
  });

  it('is solved half-way through a turn: only the level layers turn, until one turn lines them up', () => {
    const s = State.solved(model);
    expect(free(s).sort()).toEqual(['D', 'E', 'U']);
    // A whole quarter turn of a level layer does not help.
    for (const name of ['U', 'D', 'E']) {
      const t = s.clone();
      expect(t.apply(parseTurns(model, name)[0])).toBe(true);
      expect(free(t).sort()).toEqual(['D', 'E', 'U']);
    }
    expect(spec.lead).toHaveLength(1);
    expect(s.apply(parseTurns(model, spec.lead[0])[0])).toBe(true);
    expect(free(s)).toHaveLength(9);
  });

  it('starts its scramble with that turn, after which nothing is ever blocked', () => {
    let moved = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const turns = scramble(model, mulberry32(seed));
      expect(formatTurn(model, turns[0])).toBe(spec.lead[0]);
      expect(turns.length).toBeGreaterThanOrEqual(30);
      const s = State.solved(model);
      turns.forEach((t, i) => {
        if (i) expect(free(s)).toHaveLength(9);
        expect(s.apply(t)).toBe(true);
      });
      // Upright layers really turn: pieces leave their own layer.
      const up: Vec3 = [0, 1, 0];
      moved += model.pieces.filter((p, k) => Math.abs(dot(mat3Vec(s.matrix(k), p.center), up) - dot(p.center, up)) > 0.2).length / 20;
    }
    // Chance puts half of the 8 corners, two thirds of the 12 edges and about half of the 6 centres in another layer: 15.
    expect(moved).toBeGreaterThan(13);
    expect(moved).toBeLessThan(17);
  });
});

describe.each(['diansheng-blade-cube', 'diansheng-shield-cube'] as const)('%s', (id) => {
  const model = modelOf(id);
  const { spec } = model;
  it('is a plain 3×3 on its long diagonal: nine layers, none ever blocked', () => {
    expect(spec.lead).toEqual([]);
    for (let seed = 1; seed <= 20; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        expect(s.free().size).toBe(9);
        s.apply(t);
      }
    }
  });
});

it('the blade is a rhombohedron: six sides, none of them round the two tips of the diagonal alone', () => {
  const top = normalize([1, 1, 1]);
  const up = specOf('diansheng-blade-cube').bodies[0].faces.map((f) => (f.s.kind === 'plane' ? dot(f.s.n, top) : 0));
  expect(up.filter((x) => Math.abs(x - 1 / 3) < 1e-9)).toHaveLength(3);
  expect(up.filter((x) => Math.abs(x + 1 / 3) < 1e-9)).toHaveLength(3);
  // Every side shows nine tiles less the one the tips leave out.
  expect(modelOf('diansheng-blade-cube').stickerCount).toBe(48);
});

it("the shield's sides run through the cube's own edges", () => {
  const { faces } = specOf('diansheng-shield-cube').bodies[0];
  const sides = faces.slice(0, 6);
  for (const f of sides) if (f.s.kind === 'plane') expect(f.s.d).toBeCloseTo(Math.SQRT2, 9);
  expect(new Set(sides.map((f) => f.color)).size).toBe(6);
});
