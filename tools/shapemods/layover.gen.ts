/**
 * Writes the app's final meshes for layover.py: fit-out/shapemods/mesh/<id>.json. `wrong` is the same puzzle with every cut
 * moved by 0.05 units, to show that the layover tells a wrong model from the right one.
 *   ONLY=id,id npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { SHAPE_MODS } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { buildPieces } from '../../src/shapemods/render/csg';
import type { Spec } from '../../src/shapemods/spec';
import { specOf } from '../../src/shapemods/specs';
import { grown } from '../../src/shapemods/surface';

async function dump(spec: Spec) {
  const wasm = await Module();
  wasm.setup();
  const model = new Model(spec);
  return buildPieces(wasm, model, model.pieces).map((b) => ({ p: Array.from(b.positions, (x) => +x.toFixed(4)), i: Array.from(b.indices), c: Array.from(b.paint) }));
}
const wrong = (s: Spec): Spec => ({ ...s, cuts: s.cuts.map((c) => ({ ...c, s: grown(c.s, 0.05) })) });
mkdirSync('fit-out/shapemods/mesh', { recursive: true });
it.each(SHAPE_MODS.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  const s = specOf(id);
  const cuts = s.cuts.map((c) => c.s);
  const mid = s.middle ?? [0, 0, 0];
  writeFileSync(`fit-out/shapemods/mesh/${id}.json`, JSON.stringify({ body: s.body.map((f) => f.s), cuts, mid, sides: new Model(s).pieces.map((p) => p.sides), right: await dump(s), wrong: await dump(wrong(s)).catch(() => null) }));
});
