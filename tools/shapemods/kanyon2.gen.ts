/**
 * The app's final meshes of Kanyon's 2x2 Constrained and Bandaged Circle for kanyon2_layover.py, in the states their photos show;
 * `wrong` is the same with the upright cuts turned by 4 degrees, and the layers and the circle 0.05 units off.  -> fit-out/kanyon2/mesh-<state>.json
 *   npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/kanyon2.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { axisAngleMat3, mat3Vec } from '../../src/puzzle/vec';
import type { ShapeModId } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { parseTurns } from '../../src/shapemods/notation';
import { buildPieces } from '../../src/shapemods/render/csg';
import { specOf } from '../../src/shapemods/specs';
import { State } from '../../src/shapemods/state';
import { grown } from '../../src/shapemods/surface';

const STATES: readonly (readonly [name: string, id: ShapeModId, alg: string])[] = [
  ['constrained', 'kanyon-2x2-constrained-square-1', ''],
  ['circle', 'kanyon-bandaged-circle-square-1', ''],
  // The shop's second photo, and the video at 1:45.
  ['half', 'kanyon-bandaged-circle-square-1', "(-2,0) / u6 / (2,0)"],
  ['step', 'kanyon-bandaged-circle-square-1', "(-2,0) / u1' / (2,0)"],
];
mkdirSync('fit-out/kanyon2', { recursive: true });
it.each(STATES)('%s', async (name, id, alg) => {
  const wasm = await Module();
  wasm.setup();
  const right = specOf(id);
  const model = new Model(right);
  const state = State.solved(model);
  for (const t of parseTurns(model, alg)) if (!state.apply(t)) throw new Error(`${name} is blocked`);
  const dump = (m: Model) =>
    buildPieces(wasm, m, m.core ? [...m.pieces, m.core] : m.pieces).map((b, i) => {
      const p: number[] = [];
      for (let k = 0; k < b.positions.length; k += 3) {
        const v = [b.positions[k], b.positions[k + 1], b.positions[k + 2]] as const;
        p.push(...(alg && i < m.pieces.length ? mat3Vec(state.matrix(i), v) : v).map((x) => +x.toFixed(4)));
      }
      return { p, i: Array.from(b.indices), c: Array.from(b.paint) };
    });
  const wrong = new Model({ ...right, cuts: right.cuts.map((c) => ({ ...c, s: c.s.kind === 'plane' && Math.abs(c.s.n[1]) < 0.5 ? { ...c.s, n: mat3Vec(axisAngleMat3([0, 1, 0], (4 * Math.PI) / 180), c.s.n) } : grown(c.s, 0.05) })) });
  writeFileSync(`fit-out/kanyon2/mesh-${name}.json`, JSON.stringify({ right: dump(model), wrong: dump(wrong) }));
});
