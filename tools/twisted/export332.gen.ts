/**
 * npx vite-node tools/twisted/export332.gen.ts   The meshes of the two Crazy 3×3×2s in the format of tools/gridmods/export.gen.ts, for
 * tools/gridmods/layover.py: as in the app, and `wrong`, with every upright cut 0.08 off its place.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { CRAZY_BODIES } from '../../src/assorted/families/crazy332';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import type { Spec } from '../../src/assorted/spec';
import { grown } from '../../src/assorted/surface';
import { dot, normalize, sub } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
mkdirSync('fit-out/gridmods/mesh', { recursive: true });
for (const id of Object.keys(CRAZY_BODIES) as AssortedId[]) {
  const right: Spec = { id, ...CRAZY_BODIES[id]!() };
  const off = { ...right, cuts: right.cuts.map((c) => ({ ...c, s: c.s.kind === 'plane' && Math.abs(c.s.n[1]) < 0.5 ? grown(c.s, 0.08) : c.s })), under: undefined };
  for (const [name, spec] of [['right', right], ['wrong', off]] as const) {
    const model = new Model(spec);
    const built = buildPieces(wasm, model, [...model.pieces]);
    const n = built.reduce((s, b) => s + b.indices.length / 3, 0);
    const at = new Float32Array(9 * n);
    const tag = new Uint16Array(3 * n);
    let t = 0;
    built.forEach((b, k) => {
      for (let i = 0; i < b.indices.length; i += 3, t++) {
        for (let j = 0; j < 9; j++) at[9 * t + j] = b.positions[3 * b.indices[i + Math.floor(j / 3)] + (j % 3)];
        const face = b.paint[b.indices[i]];
        const p = [0, 1, 2].map((j) => at[9 * t + j]) as [number, number, number];
        // The side a sticker lies on: a foil shines differently on each.
        const q = [1, 2].map((v) => sub([at[9 * t + 3 * v], at[9 * t + 3 * v + 1], at[9 * t + 3 * v + 2]], p));
        const out = normalize([q[0][1] * q[1][2] - q[0][2] * q[1][1], q[0][2] * q[1][0] - q[0][0] * q[1][2], q[0][0] * q[1][1] - q[0][1] * q[1][0]]);
        const side = face < 0 ? 0 : 1 + spec.body.reduce((m, f, x) => (f.s.kind === 'plane' && spec.body[m].s.kind === 'plane' && dot(f.s.n, out) > dot((spec.body[m].s as typeof f.s).n, out) ? x : m), 0);
        tag.set([k, face < 0 ? 1 : 2 + spec.body[side - 1].color, side], 3 * t);
      }
    });
    writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.bin`, Buffer.concat([Buffer.from(Uint32Array.of(n).buffer), Buffer.from(at.buffer), Buffer.from(tag.buffer)]));
    writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.json`, JSON.stringify({ colors: spec.colors, plastic: spec.look.plastic, middle: spec.offset!.map((x) => -x), radius: model.radius, views: spec.views, core: null, paint: false }));
    console.log(id, name, model.pieces.length, 'pieces', n, 'triangles');
  }
}
