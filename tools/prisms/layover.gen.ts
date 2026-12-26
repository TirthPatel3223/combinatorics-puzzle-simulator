/**
 * Writes the app's final meshes for layover.py: fit-out/prisms/mesh/<id>.json. `wrong` is the same puzzle with every cut
 * moved by 0.05 units, to show that the layover tells a wrong model from the right one.
 *   ONLY=id,id npx vitest run --config tools/prisms/vitest.config.ts tools/prisms/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { PRISMS } from '../../src/prisms/ids';
import { Model } from '../../src/prisms/model';
import { buildPieces } from '../../src/prisms/render/csg';
import type { Spec } from '../../src/prisms/spec';
import { specOf } from '../../src/prisms/specs';
import { grown } from '../../src/prisms/surface';

async function dump(spec: Spec) {
  const wasm = await Module();
  wasm.setup();
  const model = new Model(spec);
  return buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces).map((b) => ({ p: Array.from(b.positions, (x) => +x.toFixed(4)), i: Array.from(b.indices), c: Array.from(b.paint) }));
}
const wrong = (s: Spec): Spec => ({ ...s, cuts: s.cuts.map((c) => ({ ...c, s: grown(c.s, 0.05) })) });
mkdirSync(env.MESH ?? 'fit-out/prisms/mesh', { recursive: true });
it.each(PRISMS.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  const own = specOf(id);
  // BORDER tries another width of the black border.
  const s = env.BORDER && own.look.border ? { ...own, look: { ...own.look, border: Number(env.BORDER) } } : own;
  writeFileSync(`${env.MESH ?? 'fit-out/prisms/mesh'}/${id}.json`, JSON.stringify({ right: await dump(s), wrong: await dump(wrong(s)).catch(() => null) }));
});
