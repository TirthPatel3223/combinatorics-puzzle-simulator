/**
 * npx vite-node tools/dodeca/export.gen.ts <id,id,...> [right|wrong|both]
 * Writes the final meshes (as shown in the app, solved) for tools/dodeca/layover.py: every triangle with its piece and
 * colour (1 plastic, 2 + zone coloured). `wrong` is the same puzzle with its cuts 8% off, to show that the layover tells
 * a wrong model from a right one.
 *
 * VARY='{"name": {"look": {...}, "cut": {...}}}' writes <id>.<name> with those sizes instead, for layover.py --vary.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { SphereGeometry } from 'three';
import { mat3Vec } from '../../src/puzzle/vec';
import { buildModel, dodecaModel, zoneAt, type DodecaModel } from '../../src/dodeca/model';
import type { Region } from '../../src/dodeca/region';
import { knobOf, solidsOf } from '../../src/dodeca/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
function dump(model: DodecaModel, file: string) {
  const solids = solidsOf(wasm, model);
  const at: number[] = [];
  const tag: number[] = [];
  const add = (p: Float32Array, id: number, home: Parameters<typeof mat3Vec>[0], label: (t: number, mid: [number, number, number]) => number) => {
    for (let t = 0; t < p.length / 9; t++) {
      const q = [0, 1, 2].map((j) => mat3Vec(home, [p[9 * t + 3 * j], p[9 * t + 3 * j + 1], p[9 * t + 3 * j + 2]]));
      at.push(...q.flat());
      tag.push(id, label(t, [0, 1, 2].map((a) => (q[0][a] + q[1][a] + q[2][a]) / 3) as [number, number, number]));
    }
  };
  for (const piece of model.pieces.slice(0, model.surface)) {
    const s = solids[piece.kind];
    add(s.positions, piece.id, piece.home, (t, mid) => (model.spec.look.bare && s.outside[t] ? 2 + zoneAt(model.spec, mid) : 1));
    const knob = knobOf(model, piece.kind);
    if (knob) add(Float32Array.from(new SphereGeometry(knob.r, 24, 16).toNonIndexed().getAttribute('position').array, (x, i) => x + knob.at[i % 3]), piece.id, piece.home, () => 1);
    for (const k of s.stickers) add(k.positions, piece.id, piece.home, (_, mid) => 2 + zoneAt(model.spec, mid));
  }
  writeFileSync(file, Buffer.concat([Buffer.from(Uint32Array.of(tag.length / 2).buffer), Buffer.from(Float32Array.from(at).buffer), Buffer.from(Uint16Array.from(tag).buffer)]));
}
const off = (r: Region): Region =>
  r.type === 'half' ? { ...r, d: r.d + (r.d > 0.6 ? -0.08 : 0.08) } : r.type === 'ball' ? { ...r, r: r.r * 0.92, c: r.c } : r.type === 'cone' ? { ...r, angle: r.angle * 0.92 } : { ...r, profile: r.profile.map(([a, b]) => [a, b + 0.06] as [number, number]) };
mkdirSync('fit-out/dodeca/mesh', { recursive: true });
const which = process.argv[3] ?? 'both';
for (const id of process.argv[2].split(',')) {
  const model = dodecaModel(id as never);
  if (process.env.VARY) {
    for (const [name, v] of Object.entries(JSON.parse(process.env.VARY) as Record<string, { look?: object; cut?: object; spec?: object }>))
      dump(buildModel({ ...model.spec, look: { ...model.spec.look, ...v.look }, cut: { ...model.spec.cut, ...v.cut } as Region, ...v.spec }), `fit-out/dodeca/mesh/${id}.${name}`);
    continue;
  }
  if (which !== 'wrong') dump(model, `fit-out/dodeca/mesh/${id}.right`);
  if (which !== 'right') dump(buildModel({ ...model.spec, cut: off(model.spec.cut) }), `fit-out/dodeca/mesh/${id}.wrong`);
  console.log(id, 'written');
}
