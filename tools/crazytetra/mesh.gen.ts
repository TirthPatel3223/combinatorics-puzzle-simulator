/**
 * The app's final meshes for layover.py: fit-out/crazytetra/mesh/<id>.json, in shares of the distance to a face. `wrong` is the same
 * puzzle with every cut moved by 0.06. ONLY=id,id picks puzzles; TWIST adds a layer turned halfway where a photo shows one.
 *   ONLY=... npx vitest run --config tools/crazytetra/vitest.config.ts tools/crazytetra/mesh.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { kindsOf } from '../../src/assorted/scramble';
import type { Spec } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { CRAZY_TETRAS, UNIT } from '../../src/assorted/families/crazytetra';
import { grown } from '../../src/assorted/surface';

const pack = (a: Float32Array | Uint32Array | Int16Array): string => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const ids = ASSORTED.filter((p) => p.id in CRAZY_TETRAS && (!env.ONLY || env.ONLY.split(',').includes(p.id))).map((p) => [p.id] as const);
mkdirSync('fit-out/crazytetra/mesh', { recursive: true });
it.each(ids)('%s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const dump = (spec: Spec) => {
    const model = new Model(spec);
    return buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces).map((b) => ({ p: pack(b.positions.map((x) => x / UNIT)), i: pack(b.indices), c: pack(b.paint.map((c) => (c >= INK ? spec.body.length + c - INK : c))), faults: b.faults }));
  };
  const s = specOf(id);
  const m = new Model(s);
  const wrong = { ...s, cuts: s.cuts.map((c) => ({ ...c, s: grown(c.s, 0.06 * UNIT) })), marks: undefined };
  writeFileSync(`fit-out/crazytetra/mesh/${id}.json`, JSON.stringify({
    colors: [...s.body.map((f) => s.colors[f.color]), ...s.colors], plastic: s.look.plastic, kinds: kindsOf(m), stickerless: s.look.skin === 'paint',
    layers: s.grips.map((g, i) => ({ name: g.name, axis: g.axis, members: State.solved(m).members(i) })), right: dump(s), wrong: env.WRONG ? dump(wrong) : null,
  }));
}, 300000);
