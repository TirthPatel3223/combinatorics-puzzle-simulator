/** Meshes and numbers without a browser, drawn by rast.py. PACK=1: thinned out as `npm run bake` does it. IDS=a,b OUT=dir npx vite-node tools/assorted/quicklook.gen.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { gzipSync } from 'node:zlib';
import Module from 'manifold-3d';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { type BuiltPiece, INK, buildPieces } from '../../src/assorted/render/csg';
import type { Spec } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { plane } from '../../src/assorted/surface';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { unpackGeometry } from '../../src/render/geometryFile';
import { packGeometry } from '../../src/render/geometryPack';

/** A deliberately wrong model, to see what the layover makes of it: SLANT=<degrees from the horizontal, not 60>, CAP=<height of the ring, not 0.5>. */
function altered(spec: Spec): Spec {
  const [slant, cap] = [env.SLANT, env.CAP].map((x) => (x ? Number(x) : 0));
  if (!slant && !cap) return spec;
  const cuts = spec.cuts.map((c) => {
    if (c.s.kind !== 'plane') return c;
    const n = [...c.s.n];
    const big = n.findIndex((x) => Math.abs(Math.abs(x) - Math.sqrt(0.75)) < 1e-6);
    const small = n.findIndex((x) => Math.abs(Math.abs(x) - 0.5) < 1e-6);
    if (slant && big >= 0 && small >= 0) {
      const a = (slant * Math.PI) / 180;
      [n[big], n[small]] = [Math.sign(n[big]) * Math.sin(a), Math.sign(n[small]) * Math.cos(a)];
      return { ...c, s: plane(n as unknown as Vec3, 0) };
    }
    return cap && c.s.d > 0 ? { ...c, s: plane(c.s.n, cap) } : c;
  });
  return { ...spec, cuts };
}

const out = env.OUT ?? 'fit-out/newbodies/mesh';
mkdirSync(out, { recursive: true });
const wasm = await Module();
wasm.setup();
for (const id of env.IDS!.split(',') as AssortedId[]) {
  const t0 = Date.now();
  const model = new Model(altered(specOf(id)));
  const { spec } = model;
  const st = State.solved(model);
  console.log(id, 'pieces', model.pieces.length, 'core', !!model.core, 'group', spec.group.length, 'free', st.free().map((g) => spec.grips[g].name).join(' '), Date.now() - t0, 'ms');
  for (const m of parseSequence(model, env.SEQ ?? '')) if (!st.apply(resolveMove(st, m)!)) throw new Error('blocked');
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  let built = buildPieces(wasm, model, model.pieces);
  if (env.PACK) {
    const bytes = await packGeometry(built);
    built = unpackGeometry(bytes) as BuiltPiece[];
    console.log('  packed', Math.round(gzipSync(bytes).length / 1024), 'kB');
  }
  const [v, n, c, f]: number[][] = [[], [], [], []];
  built.forEach((b, i) => {
    const base = v.length / 3;
    const m = st.matrix(i);
    for (let k = 0; k < b.paint.length; k++) {
      v.push(...mat3Vec(m, [b.positions[3 * k], b.positions[3 * k + 1], b.positions[3 * k + 2]]));
      n.push(...mat3Vec(m, [b.normals[3 * k], b.normals[3 * k + 1], b.normals[3 * k + 2]]));
      const p = b.paint[k];
      c.push(...rgb(p < 0 ? spec.look.plastic : p >= INK ? spec.colors[p - INK] : spec.colors[spec.body[p].color]));
    }
    for (const x of b.indices) f.push(x + base);
  });
  const name = `${out}/${id}${env.TAG ?? ''}`;
  const all = Buffer.concat([Buffer.from(new Int32Array([v.length / 3, f.length / 3]).buffer), Buffer.from(Float32Array.from(v).buffer), Buffer.from(Float32Array.from(n).buffer), Buffer.from(Uint8Array.from(c).buffer), Buffer.from(Uint32Array.from(f).buffer)]);
  writeFileSync(`${name}.mesh`, all);
  console.log('  built', Date.now() - t0, 'ms', v.length / 3, 'vertices', f.length / 3, 'triangles', 'faults', built.filter((b) => b.faults).length);
}
