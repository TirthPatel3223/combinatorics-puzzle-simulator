/**
 * The app's final meshes of the seven big and odd Squares for bigsq_layover.py. `wrong` is the same with the upright cuts turned by
 * 4 degrees, and the level cuts and circles 0.05 units off.  -> fit-out/bigsq/mesh-<id>.json
 *   ONLY=id,id npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/bigsq.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { axisAngleMat3, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { BIG_SQUARES } from '../../src/shapemods/bigSquares';
import type { ShapeModId } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { paletteOf } from '../../src/shapemods/parts';
import { buildPieces } from '../../src/shapemods/render/csg';
import { specOf } from '../../src/shapemods/specs';
import { grown } from '../../src/shapemods/surface';

mkdirSync('fit-out/bigsq', { recursive: true });
const only = env.ONLY?.split(',');
it.each(Object.keys(BIG_SQUARES).filter((id) => !only || only.includes(id)))('%s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const right = specOf(id as ShapeModId);
  const up: Vec3 = right.grips.find((g) => g.name === 'U')!.axis;
  const dump = (m: Model) => buildPieces(wasm, m, m.core ? [...m.pieces, m.core] : m.pieces).map((b) => ({ p: Array.from(b.positions, (x) => +x.toFixed(4)), i: Array.from(b.indices), c: Array.from(b.paint) }));
  // Planes that hold the axis are turned about it, all others are moved.
  const off = axisAngleMat3(up, (4 * Math.PI) / 180);
  const wrong = new Model({ ...right, cuts: right.cuts.map((c) => ({ ...c, s: c.s.kind === 'plane' && Math.abs(c.s.d) < 1e-9 ? { ...c.s, n: mat3Vec(off, c.s.n) } : grown(c.s, 0.05) })) });
  writeFileSync(`fit-out/bigsq/mesh-${id}.json`, JSON.stringify({ palette: paletteOf(right), centre: right.middle ?? [0, 0, 0], right: dump(new Model(right)), wrong: dump(wrong) }));
});
