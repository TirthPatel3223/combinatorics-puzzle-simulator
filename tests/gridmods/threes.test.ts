import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { gap, normalAt } from '../../src/gridmods/surface';
import { THREES } from '../../src/gridmods/threes';
import { type Vec3, dot } from '../../src/puzzle/vec';

const IDS = Object.keys(THREES) as GridModId[];
/** The puzzles in one colour, which only their shape solves. */
const PLAIN: readonly GridModId[] = ['z-3x3-mirror-blocks', 'z-axis-cube', 'yj-star-cube'];

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { spec } = model;

  it('is a 3x3: nine layers, all free in every state', () => {
    expect(model.pieces).toHaveLength(26);
    expect(spec.grips).toHaveLength(9);
    const state = State.solved(model);
    const counts = spec.grips.map((_, g) => state.members(g)!.length).sort((a, b) => a - b);
    expect(counts).toEqual([8, 8, 8, 9, 9, 9, 9, 9, 9]);
    for (const t of scramble(model, mulberry32(3))) {
      expect(state.apply(t)).toBe(true);
      expect(spec.grips.every((_, g) => state.canTurn(g))).toBe(true);
    }
  });

  it('comes back after the known cycles of a 3x3', () => {
    const once = (text: string, times: number) => {
      const state = State.solved(model);
      for (let k = 1; k <= times; k++) {
        for (const t of parseTurns(model, text)) expect(state.apply(t)).toBe(true);
        if (k < times) expect(state.isSolved(), `${text} x ${k}`).toBe(false);
      }
      expect(state.isSolved(), text).toBe(true);
    };
    once("R U R' U'", 6);
    once('R', 4);
  });

  it('is scrambled by random turns that move every piece about', () => {
    let home = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const turns = scramble(model, mulberry32(seed));
      expect(turns.length).toBeGreaterThanOrEqual(30);
      const state = State.solved(model);
      for (const t of turns) state.apply(t);
      expect(state.isSolved()).toBe(false);
      home += model.pieces.filter((_, p) => dot(state.matrix(p).slice(0, 3) as unknown as Vec3, [1, 0, 0]) > 0.999 && dot(state.matrix(p).slice(3, 6) as unknown as Vec3, [0, 1, 0]) > 0.999).length;
    }
    expect(home / 30 / 26).toBeLessThan(0.15);
  });

  it('shows six colours, four or one', () => {
    expect(new Set(spec.bodies.flatMap((b) => b.faces.map((f) => f.color))).size).toBe(PLAIN.includes(id) ? 1 : id === 'yj-mastermorphix' ? 4 : 6);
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
        expect(own - most, `piece ${i - 1} towards ${a}`).toBeLessThan(0.2);
      }
    }
  });
});

it('the sides of a star slope from its tips and notches, with a distance and a normal', () => {
  const roof = specOf('yj-star-cube').bodies[0].faces.map((f) => f.s).find((s) => s.kind === 'roof')!;
  expect(roof).toBeDefined();
  for (let a = 0.05; a < 6.2; a += 0.37) {
    for (const r of [0.3, 0.8, 1.1]) {
      // Down onto the roof from far above, then along its normal.
      const q = [r * Math.cos(a), r * Math.sin(a)];
      let [lo, hi] = [0, 3];
      for (let k = 0; k < 50; k++) {
        const z = (lo + hi) / 2;
        if (gap(roof, [q[0], q[1], z]) > 0) hi = z;
        else lo = z;
      }
      const on: Vec3 = [q[0], q[1], lo];
      expect(gap(roof, on)).toBeCloseTo(0, 6);
      const n = normalAt(roof, on);
      expect(Math.hypot(...n)).toBeCloseTo(1, 6);
      expect(gap(roof, [on[0] + 1e-4 * n[0], on[1] + 1e-4 * n[1], on[2] + 1e-4 * n[2]])).toBeGreaterThan(0);
    }
  }
});
