/**
 * Writes the app's final meshes for layover.py: fit-out/assorted/mesh/<id>.json. `wrong` is the same puzzle with every cut
 * moved by 0.05 units, to show that the layover tells a wrong model from the right one.
 *   ONLY=id,id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { kindsOf } from '../../src/assorted/scramble';
import type { Spec } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { grown } from '../../src/assorted/surface';

async function dump(spec: Spec) {
  const wasm = await Module();
  wasm.setup();
  const model = new Model(spec);
  return buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces).map((b) => ({ p: Array.from(b.positions, (x, k) => +(x + (spec.offset?.[k % 3] ?? 0)).toFixed(4)), i: Array.from(b.indices), c: Array.from(b.paint) }));
}
const wrong = (s: Spec): Spec => ({ ...s, cuts: s.cuts.map((c) => ({ ...c, s: grown(c.s, 0.05) })) });
mkdirSync(env.MESH ?? 'fit-out/assorted/mesh', { recursive: true });
it.each(ASSORTED.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  const own = specOf(id);
  // BORDER tries another width of the black border.
  const s = env.BORDER && own.look.border ? { ...own, look: { ...own.look, border: Number(env.BORDER), corner: Number(env.BORDER) * 0.85 } } : own;
  writeFileSync(`${env.MESH ?? 'fit-out/assorted/mesh'}/${id}.json`, JSON.stringify({ kinds: kindsOf(new Model(s)), right: await dump(s), wrong: env.BORDER ? null : await dump(wrong(s)).catch(() => null) }));
});
