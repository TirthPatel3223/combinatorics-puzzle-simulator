import type { Manifold } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Mat3, axisAngleMat3, mat3Mul, mat3Vec } from '../../src/puzzle/vec';
import { signedArea } from '../../src/render/polygon2d';
import { loadManifoldKernel } from '../../src/render/manifold';
import { MM } from '../../src/sunminx/config';
import { FACES } from '../../src/sunminx/geometry';
import { parseSequence } from '../../src/sunminx/notation';
import { PIECES, SHAPES, shapeSamples } from '../../src/sunminx/pieces';
import { type ShapeMesh, buildShape, shapeSolid } from '../../src/sunminx/render/csg';
import { SunminxState } from '../../src/sunminx/state';

let meshes: ShapeMesh[];
let solids: Manifold[];

beforeAll(async () => {
  const wasm = await loadManifoldKernel();
  meshes = SHAPES.map((_, s) => buildShape(wasm, s));
  solids = SHAPES.map((_, s) => shapeSolid(wasm, s));
}, 120_000);

const mm2 = (a: number) => a / (MM * MM);

describe('meshes', () => {
  it('builds every shape with real volume and one sticker on each of its faces', () => {
    meshes.forEach((m, s) => {
      expect(m.volume / MM ** 3, SHAPES[s].name).toBeGreaterThan(30);
      expect(m.stickers.map((k) => k.face)).toEqual(SHAPES[s].faces);
      for (const k of m.stickers) expect(mm2(Math.abs(signedArea(k.outline))), SHAPES[s].name).toBeGreaterThan(3);
    });
  });

  it('gives mirror-image kites stickers of the same size, and a decagon about 32 mm across', () => {
    const area = (name: string) => mm2(Math.abs(signedArea(meshes[SHAPES.findIndex((s) => s.name === name)].stickers[0].outline)));
    expect(area('kite-a')).toBeCloseTo(area('kite-b'), 0);
    expect(Math.sqrt((4 * area('centre')) / Math.PI)).toBeGreaterThan(30);
    expect(Math.sqrt((4 * area('centre')) / Math.PI)).toBeLessThan(36);
  });

  it('never drives one piece into another, at rest or mid-turn', () => {
    const samples = shapeSamples();
    const place = (s: number, m: Mat3) => solids[s].transform([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1]);
    for (const [setup, turn] of [['', 'U+'], ['R+ U', 'R-'], ['R+ U R-', 'F+']]) {
      const state = SunminxState.solved();
      for (const m of parseSequence(setup)) state.apply(m);
      const move = parseSequence(turn)[0];
      const moving = new Set(state.checkTurn(move.face).moving);
      for (const fraction of [0.3, 0.7]) {
        const spin = axisAngleMat3(FACES[move.face].n, ((-move.k * Math.PI) / 5) * fraction);
        const world = PIECES.map((p, id) => {
          const m = moving.has(id) ? mat3Mul(spin, state.orientation(id)) : state.orientation(id);
          return { m, c: mat3Vec(m, samples[p.shape].centre), r: samples[p.shape].radius };
        });
        let total = 0;
        for (const a of moving) {
          let ma: Manifold | null = null;
          for (let b = 0; b < PIECES.length; b++) {
            if (moving.has(b)) continue;
            const [A, B] = [world[a], world[b]];
            if (Math.hypot(A.c[0] - B.c[0], A.c[1] - B.c[1], A.c[2] - B.c[2]) > A.r + B.r) continue;
            ma ??= place(PIECES[a].shape, A.m);
            const mb = place(PIECES[b].shape, B.m);
            const both = ma.intersect(mb);
            total += both.volume() / MM ** 3;
            both.delete();
            mb.delete();
          }
          ma?.delete();
        }
        expect(total, `${setup} | ${turn} at ${fraction}: mm³ of overlap`).toBeLessThan(0.01);
      }
    }
  }, 120_000);
});
