import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { gap, normalAt, ridged, wavy } from '../../src/gridmods/surface';
import { WARPS, inRing } from '../../src/gridmods/warps';
import { type Vec3, add, length, scale, sub } from '../../src/puzzle/vec';
import { checkBodies } from './bodies';

const IDS = Object.keys(WARPS) as GridModId[];
checkBodies(IDS);

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { grips, bodies, look } = model.spec;

  it('is a 3×3: 26 pieces in 26 places, and nothing ever blocks', () => {
    expect(grips).toHaveLength(9);
    const start = State.solved(model);
    expect(new Set(model.pieces.map((_, p) => grips.map((_, g) => start.side(g, p)).join())).size).toBe(26);
    for (let seed = 1; seed <= 10; seed++) {
      const s = State.solved(model);
      const turns = scramble(model, mulberry32(seed));
      expect(turns).toHaveLength(40);
      for (const t of turns) {
        expect(s.apply(t)).toBe(true);
        expect(s.free().size).toBe(9);
      }
    }
  });

  it('shows as many colours on every piece as it should', async () => {
    const wasm = await Module();
    wasm.setup();
    let i = 0;
    for (const b of pieceBuilder(wasm, model, model.pieces)) {
      const { block } = model.pieces[i++];
      const outer = [0, 1, 2].filter((k) => !Number.isFinite(block.lo[k]) || !Number.isFinite(block.hi[k])).length;
      const colors = new Set([...b.paint].filter((p) => p >= 0)).size;
      if (bodies[block.body].faces.some((f) => f.split)) expect(colors).toBeGreaterThanOrEqual(2);
      else if (look.skin !== 'paint') expect(colors).toBe(Math.min(outer, model.spec.colors.length));
      else expect(colors).toBeGreaterThanOrEqual(1);
    }
    expect(i).toBe(26);
  });
});

it('a sticker of several colours counts once', () => {
  expect(new Model(specOf('yj-inequilateral-3x3')).stickerCount).toBe(54);
});

it('the Geo Cubes keep the pieces that the photos show', () => {
  const counts = ['a', 'b', 'c'].map((x) => new Model(specOf(`mfjs-geo-cube-${x}` as GridModId)).pieces.filter((p) => p.block.body === 0).length);
  // B lacks a 2×2×3 block, C a 2×2×2 one; both hold the core, which was never a piece.
  expect(counts).toEqual([12, 26 - 11, 26 - 7]);
  const ring = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].filter((z) => inRing(x, y, z)).map((z): Vec3 => [x, y, z])));
  // Each piece of the ring touches the next: every one has exactly two neighbours.
  for (const p of ring) expect(ring.filter((q) => length(sub(p, q)) === 1)).toHaveLength(2);
});

it('wavy and ridged surfaces measure along their normals', () => {
  const wave = wavy(1, -1, [1.023, -0.09, -0.289, 0.023]);
  const dipper = ridged([0.4, 0.4, 0], [1, 1, 0], 0.306, 0.02, 0.45, 0.31);
  if (wave.kind !== 'wavy' || dipper.kind !== 'ridged') throw new Error();
  const check = (s: typeof wave | typeof dipper, start: Vec3) => {
    let p = start;
    for (let i = 0; i < 30; i++) p = sub(p, scale(normalAt(s, p), gap(s, p)));
    expect(Math.abs(gap(s, p))).toBeLessThan(1e-6);
    const n = normalAt(s, p);
    expect(length(n)).toBeCloseTo(1, 9);
    expect(gap(s, add(p, scale(n, 1e-4))) / 1e-4).toBeGreaterThan(0.9);
    expect(gap(s, add(p, scale(n, -1e-4))) / 1e-4).toBeLessThan(-0.9);
  };
  for (const [u, v] of [[0, 0], [0.5, 0.2], [-0.7, 0.6], [0.3, -0.75]]) check(wave, [u, -0.9, v]);
  for (let a = 0.13; a < 3; a += 0.37) check(dipper, [0.4 + 0.3 * Math.cos(a), 0.4 + 0.2 * Math.sin(a), 0.22 * Math.sin(a)]);
});
