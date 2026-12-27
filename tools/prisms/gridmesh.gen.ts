/**
 * npx vite-node tools/prisms/gridmesh.gen.ts <id> [name] ['{"shift": 0.05, "moves": "F", "size": [1, 0.9, 1], "look": {"round": 0.04}}']
 * Writes the final meshes the way tools/gridmods/export.gen.ts does, for the layover and outline tools there. The changes
 * make another model: every cut moved outwards, the body stretched, a look's numbers; "moves" plays an algorithm first;
 * "cuts": [level, line] sets the Star Barrel's.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Model } from '../../src/prisms/model';
import { parseSequence, resolveMove } from '../../src/prisms/notation';
import type { PrismId } from '../../src/prisms/ids';
import { buildPieces } from '../../src/prisms/render/csg';
import { INK } from '../../src/prisms/render/tags';
import type { Spec } from '../../src/prisms/spec';
import { specOf } from '../../src/prisms/specs';
import { State } from '../../src/prisms/state';
import { type Surf, grown } from '../../src/prisms/surface';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const [, , id, name = 'right', text] = process.argv;
const c = text ? JSON.parse(text) : {};
const own = specOf(id as PrismId);
const cut = (s: Surf, i: number): Surf => grown(s.kind === 'plane' && c.cuts ? { ...s, d: i < 2 ? (i ? -1 : 1) * c.cuts[0] : c.cuts[1] } : s, c.shift ?? 0);
const spec: Spec = {
  ...own,
  cuts: own.cuts.map((x, i) => ({ ...x, s: cut(x.s, i) })),
  body: own.body.map((f, i) => (c.half && i < 2 && f.s.kind === 'plane' ? { ...f, s: { ...f.s, d: c.half } } : f)),
  look: { ...own.look, ...c.look },
};
const wasm = await loadManifoldKernel();
mkdirSync('fit-out/gridmods/mesh', { recursive: true });
const model = new Model(spec);
const state = State.solved(model);
if (c.moves) for (const m of parseSequence(model, c.moves)) if (!state.apply(resolveMove(state, m)!)) throw new Error('blocked');
const built = buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces);
const n = built.reduce((s, b) => s + b.indices.length / 3, 0);
const at = new Float32Array(9 * n);
const tag = new Uint16Array(3 * n);
let t = 0;
built.forEach((b, k) => {
  const turn = (p: Vec3) => (k < model.pieces.length ? mat3Vec(state.matrix(k), p) : p);
  for (let i = 0; i < b.indices.length; i += 3, t++) {
    for (let j = 0; j < 3; j++) {
      const q = 3 * b.indices[i + j];
      at.set(turn([b.positions[q], b.positions[q + 1], b.positions[q + 2]]), 9 * t + 3 * j);
    }
    const paint = b.paint[b.indices[i]];
    const color = paint < 0 ? -1 : paint >= INK ? paint - INK : spec.body[paint].color;
    tag.set([k, color + 2, color + 1], 3 * t);
  }
});
writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.bin`, Buffer.concat([Buffer.from(Uint32Array.of(n).buffer), Buffer.from(at.buffer), Buffer.from(tag.buffer)]));
const views = spec.views;
writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.json`, JSON.stringify({ colors: spec.colors, plastic: spec.look.plastic, middle: [0, 0, 0], radius: model.radius, views, core: null, paint: true }));
console.log(id, name, model.pieces.length, 'pieces', model.count, 'counted', n, 'triangles', built.filter((b) => b.faults || !b.indices.length).length, 'faults');
