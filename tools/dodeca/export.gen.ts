/**
 * npx vite-node tools/dodeca/export.gen.ts <id,id,...> [right|wrong|both]
 * Writes the final meshes (as shown in the app, solved) for tools/dodeca/layover.py: every triangle with its piece and
 * colour (1 plastic, 2 + zone coloured). `wrong` is the same puzzle with its cuts 8% off, to show that the layover tells
 * a wrong model from a right one.
 *
 * VARY='{"name": {"look": {...}, "cut": {...}}}' writes <id>.<name> with those sizes instead, for layover.py --vary; "crazy": {d, bend, radii} for the crazy ones.
 * MOVES='U+2 F' AS=<name> writes <name>.right and .wrong with these moves played, for photos of a puzzle that is not at home.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { SphereGeometry } from 'three';
import { mat3Vec } from '../../src/puzzle/vec';
import { buildModel, dodecaModel, zoneAt, type DodecaModel } from '../../src/dodeca/model';
import type { DodecaSpec } from '../../src/dodeca/specs';
import type { Region } from '../../src/dodeca/region';
import { hasLock, knobOf, padlock, solidsOf } from '../../src/dodeca/render/meshes';
import { BIGMINX_IDS, type BigminxId } from '../../src/bigminx/ids';
import { crazy } from '../../src/dodeca/crazy';
import { resolveAlgorithm } from '../../src/dodeca/notation';
import { DodecaState } from '../../src/dodeca/state';
import { VIEW_SCALE } from '../../src/dodeca/config';
import { bigminxModel, buildModel as buildBig } from '../../src/bigminx/model';
import { tileGeometry } from '../../src/bigminx/render/meshes';
import { BIGMINX_SPECS } from '../../src/bigminx/specs';
import { SPOT } from '../../src/bigminx/state';
import { GROUP } from '../../src/petaminx/geometry';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
function dump(model: DodecaModel, file: string) {
  const state = DodecaState.solved(model);
  const moves = resolveAlgorithm(state, process.env.MOVES ?? '');
  if (moves.error) throw new Error(moves.error);
  moves.turns.forEach((t) => state.apply(t));
  const solids = solidsOf(wasm, model);
  const at: number[] = [];
  const tag: number[] = [];
  const add = (p: Float32Array, id: number, home: Parameters<typeof mat3Vec>[0], label: (t: number, mid: [number, number, number]) => number) => {
    for (let t = 0; t < p.length / 9; t++) {
      const q = [0, 1, 2].map((j) => mat3Vec(home, [p[9 * t + 3 * j], p[9 * t + 3 * j + 1], p[9 * t + 3 * j + 2]]));
      at.push(...q.flatMap((x) => mat3Vec(state.matrix(id), x)));
      tag.push(id, label(t, [0, 1, 2].map((a) => (q[0][a] + q[1][a] + q[2][a]) / 3) as [number, number, number]));
    }
  };
  for (const piece of model.pieces.slice(0, model.surface)) {
    const s = solids[piece.kind];
    add(s.positions, piece.id, piece.home, (t, mid) => (model.spec.look.bare && s.outside[t] ? 2 + zoneAt(model.spec, mid) : 1));
    const knob = knobOf(model, piece.kind);
    if (knob) add(Float32Array.from(new SphereGeometry(knob.r, 24, 16).toNonIndexed().getAttribute('position').array, (x, i) => x + knob.at[i % 3]), piece.id, piece.home, () => 1);
    for (const k of s.stickers) add(k.positions, piece.id, piece.home, (_, mid) => 2 + zoneAt(model.spec, mid));
    if (hasLock(model, piece.kind)) {
      const lock = padlock(model.spec.solid.faces[model.kinds[piece.kind].faces[0]].n, piece.home);
      add(Float32Array.from(lock.geometry.clone().applyMatrix4(lock.matrix).toNonIndexed().getAttribute('position').array, (x) => (1.002 * x) / VIEW_SCALE), piece.id, piece.home, () => 1);
    }
  }
  writeFileSync(file, Buffer.concat([Buffer.from(Uint32Array.of(tag.length / 2).buffer), Buffer.from(Float32Array.from(at).buffer), Buffer.from(Uint16Array.from(tag).buffer)]));
}
/** The many-layered minxes keep their meshes instanced: one per tile kind, home places from the model. */
function dumpBig(id: BigminxId, file: string, wrong: boolean) {
  const own = BIGMINX_SPECS[id];
  const model = wrong ? buildBig({ ...own, cuts: own.cuts.map((c) => own.cuts[own.cuts.length - 1] + 0.012 + 0.85 * (c - own.cuts[own.cuts.length - 1])) }) : bigminxModel(id);
  const at: number[] = [];
  const tag: number[] = [];
  const faces = model.kinds.map((k) => k.stickers.map((s) => ({ p: tileGeometry(model.spec.cuts, model.spec.bulge, s.tile).getAttribute('position').array, turn: s.turn })));
  model.pieces.forEach((piece, i) => faces[piece.kind].forEach(({ p, turn }) => {
    for (let t = 0; t < p.length; t += 9) {
      for (let j = 0; j < 9; j += 3) at.push(...mat3Vec(GROUP[piece.home], mat3Vec(GROUP[turn], [p[t + j], p[t + j + 1], p[t + j + 2]])));
      tag.push(i, 2 + SPOT[piece.home * 12 + SPOT[turn * 12]]);
    }
  }));
  writeFileSync(file, Buffer.concat([Buffer.from(Uint32Array.of(tag.length / 2).buffer), Buffer.from(Float32Array.from(at).buffer), Buffer.from(Uint16Array.from(tag).buffer)]));
}
const off = (r: Region): Region =>
  r.type === 'half' ? { ...r, d: r.d + (r.d > 0.6 ? -0.08 : 0.08) } : r.type === 'ball' ? { ...r, r: r.r * 0.92, c: r.c } : r.type === 'cone' ? { ...r, angle: r.angle * 0.92 } : { ...r, profile: r.profile.map(([a, b]) => [a, b + 0.06] as [number, number]) };
/** Another size for the ball inside, or other bars on the sunken rings. */
const resized = (spec: DodecaSpec, ball?: number, bar?: [number, number]): DodecaSpec => {
  const old = spec.inner?.ball;
  if (old && ball) spec = { ...spec, inner: { ...spec.inner!, ball }, solid: { ...spec.solid, hollow: { ...spec.solid.hollow!, r: Math.max(spec.solid.hollow!.r + ball - old, ball + 0.01) } }, caps: spec.caps!.map((c) => (c.body && c.cut.type === 'half' ? { ...c, cut: { ...c.cut, d: (c.cut.d * ball) / old } } : c)) };
  return bar ? { ...spec, solid: { ...spec.solid, sunk: { ...spec.solid.sunk!, bar, top: bar[1] + 0.02 } } } : spec;
};
mkdirSync('fit-out/dodeca/mesh', { recursive: true });
const which = process.argv[3] ?? 'both';
for (const id of process.argv[2].split(',')) {
  if ((BIGMINX_IDS as readonly string[]).includes(id)) {
    for (const w of ['right', 'wrong']) if (which === 'both' || which === w) dumpBig(id as BigminxId, `fit-out/dodeca/mesh/${id}.${w}`, w === 'wrong');
    console.log(id, 'written');
    continue;
  }
  const model = dodecaModel(id as never);
  if (process.env.VARY) {
    for (const [name, v] of Object.entries(JSON.parse(process.env.VARY) as Record<string, { look?: object; cut?: object; spec?: object; ball?: number; bar?: [number, number]; crazy?: { d: number; bend: number; radii: number[] } }>))
      dump(buildModel({ ...resized(model.spec, v.ball, v.bar), look: { ...model.spec.look, ...v.look }, cut: { ...model.spec.cut, ...v.cut } as Region, ...(v.crazy && crazy({ type: 'ball', n: [0, 1, 0], c: v.crazy.d + 1 / v.crazy.bend, r: 1 / v.crazy.bend }, v.crazy.radii, model.spec.grips.map((g) => g.code!))), ...v.spec }), `fit-out/dodeca/mesh/${id}.${name}`);
    continue;
  }
  if (which !== 'wrong') dump(model, `fit-out/dodeca/mesh/${process.env.AS ?? id}.right`);
  if (which !== 'right') dump(buildModel({ ...model.spec, cut: off(model.spec.cut), caps: model.spec.caps?.map((c) => ({ ...c, cut: off(c.cut) })) }), `fit-out/dodeca/mesh/${process.env.AS ?? id}.wrong`);
  console.log(id, 'written');
}
