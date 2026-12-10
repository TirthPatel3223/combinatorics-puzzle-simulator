import type { ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { defaultCsgOptions, shapeSolid, buildShapeGeometry, type ShapeGeometry } from '../../src/grilles2/render/csg';
import { PIECES, SHAPES } from '../../src/grilles2/pieces';
import { type Move, moveAngle, moveAxis } from '../../src/grilles2/geometry';
import { parseSequence } from '../../src/grilles2/notation';
import { GrillesState } from '../../src/grilles2/state';
import { type Mat3, axisAngleMat3, mat3Mul } from '../../src/puzzle/vec';

let wasm: ManifoldToplevel;
const geo: ShapeGeometry[] = [];
const volumes: number[] = [];

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  const opts = defaultCsgOptions();
  for (const shape of SHAPES) {
    geo.push(buildShapeGeometry(wasm, shape, opts));
    volumes.push(
      scoped((keep) => shapeSolid(wasm, shape, 0, 0, opts.segments, keep).solid.volume()),
    );
  }
}, 600_000);

describe('grilles2 meshes', () => {
  it('only puts stickers on faces the shape has', () => {
    SHAPES.forEach((shape, i) => {
      for (const s of geo[i].stickers) expect(shape.faces).toContain(s.face);
    });
  });

  it('gives every shape one sticker per coloured face', () => {
    SHAPES.forEach((shape, i) => {
      expect(geo[i].stickers.map((s) => s.face)).toEqual([...shape.faces]);
      // one outline each: a margin that pinches a sticker into islands shows up here
      for (const s of geo[i].stickers) expect(s.contours).toBe(1);
    });
  });

  it('builds every shape as one solid with positive volume', () => {
    scoped((keep) => {
      SHAPES.forEach((shape) => {
        const parts = shapeSolid(wasm, shape, 0, 0, defaultCsgOptions().segments, keep).solid.decompose();
        expect(parts.length).toBe(1);
      });
    });
    volumes.forEach((v) => expect(v).toBeGreaterThan(0));
  });

  it('has piece volumes that add up to the cube (the pieces tile it)', () => {
    const total = PIECES.reduce((sum, p) => sum + volumes[p.shape], 0);
    // The cube is [-1, 1]^3. Volumes come from manifold; the slivers the grid dropped are tiny.
    expect(Math.abs(total - 8) / 8).toBeLessThan(0.01);
  });

  it('lets no moving piece run into a still one part way through a turn', () => {
    const opts = defaultCsgOptions();
    const mat4 = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as const;
    scoped((keep) => {
      // as built for the screen (half the gap taken off the curved cuts), before the cosmetic rounding
      const solids = SHAPES.map((shape) => shapeSolid(wasm, shape, opts.gap / 2, opts.boxRound, 96, keep).solid);
      const state = GrillesState.solved();
      // from a scrambled position, so that every kind of piece sits somewhere new
      for (const m of parseSequence("UFR R ubl' F DBL dfr' U' (UFL ufl')")) state.apply(m);
      for (const move of parseSequence("R UFR ufr DBL'") as Move[]) {
        const moving = new Set(state.members(move));
        for (const t of [0.3, 0.5]) {
          const spin = axisAngleMat3(moveAxis(move), moveAngle(move) * t);
          const placed = PIECES.map((piece, i) => {
            const pose = mat3Mul(state.pose(i), piece.rot);
            const m = moving.has(i) ? mat3Mul(spin, pose) : pose;
            return keep(solids[piece.shape].transform([...mat4(m)]));
          });
          const turned = keep(wasm.Manifold.union(placed.filter((_, i) => moving.has(i))));
          const still = keep(wasm.Manifold.union(placed.filter((_, i) => !moving.has(i))));
          expect(keep(turned.intersect(still)).volume()).toBeLessThan(1e-4);
        }
      }
    });
  }, 120_000);
});
