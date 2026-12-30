/**
 * npx vite-node tools/remold/export.gen.ts <id,id…|all> [name] ['{"xtreme.notch": 0.8}']
 * npx vite-node tools/remold/export.gen.ts <id> --many <file with {"name": {…}, …}>
 * --fast at the end leaves out the inner pieces and the rounding.
 * Writes the final meshes (as in the app, solved) to fit-out/remold/mesh/<id>.<name>.bin for render.py and layover.py:
 * every triangle with its piece, colour (1 plastic, 2 + index coloured) and face, and <id>.<name>.json with the views and
 * colours. Values of FIT in src/remold/config.ts can be replaced to try sizes, "look.border" and the like replace a look's,
 * and "shift" moves every cut by so much: that makes the deliberately wrong models.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { FIT } from '../../src/remold/config';
import { SEAT } from '../../src/remold/solids';
import { REMOLD_IDS, type RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { buildPieces } from '../../src/remold/render/csg';
import { specOf } from '../../src/remold/specs';
import { grown } from '../../src/remold/surface';
import { loadManifoldKernel } from '../../src/render/manifold';

/** Without the inner pieces and without rounded edges: enough to compare the grooves. */
const fast = process.argv.includes('--fast');
const [, , which, name = 'right', change] = process.argv;
const jobs: Record<string, Record<string, any>> = name === '--many' ? JSON.parse(readFileSync(change, 'utf8')) : { [name]: change ? JSON.parse(change) : {} };
/** Puts values into FIT and returns what was there. */
function put(changes: Record<string, any>): Record<string, any> {
  const before: Record<string, any> = {};
  for (const [path, value] of Object.entries(changes)) {
    if (path === 'shift' || path.startsWith('look.')) continue;
    const keys = path.split('.');
    let at: any = keys[0] in FIT ? FIT : SEAT;
    for (const k of keys.slice(0, -1)) at = at[k];
    const last = keys[keys.length - 1];
    if (!(last in at)) throw new Error(`No ${path} in FIT`);
    before[path] = at[last];
    at[last] = value;
  }
  return before;
}
const wasm = await loadManifoldKernel();
mkdirSync('fit-out/remold/mesh', { recursive: true });
for (const [name, changes] of Object.entries(jobs)) {
const before = put(changes);
for (const id of (which === 'all' ? REMOLD_IDS : which.split(',')) as RemoldId[]) {
  try {
    const t0 = performance.now();
    const given = specOf(id);
    const own = { ...given, look: { ...given.look, ...Object.fromEntries(Object.entries(changes).filter(([k]) => k.startsWith('look.')).map(([k, v]) => [k.slice(5), v])) } };
    const model = new Model(changes.shift ? { ...own, cuts: own.cuts.map((c) => grown(c, changes.shift)) } : own);
    const built = buildPieces(wasm, model, fast ? model.outside : model.pieces, !fast);
    const n = built.reduce((s, b) => s + b.indices.length / 3, 0);
    const at = new Float32Array(9 * n);
    const tag = new Uint16Array(3 * n);
    let t = 0;
    built.forEach((b, k) => {
      for (let i = 0; i < b.indices.length; i += 3, t++) {
        for (let j = 0; j < 3; j++) for (let a = 0; a < 3; a++) at[9 * t + 3 * j + a] = b.positions[3 * b.indices[i + j] + a];
        const paint = b.paint[b.indices[i]];
        const p = [0, 1, 2].map((a) => (at[9 * t + a] + at[9 * t + 3 + a] + at[9 * t + 6 + a]) / 3) as [number, number, number];
        tag[3 * t] = k;
        tag[3 * t + 1] = paint + 2;
        tag[3 * t + 2] = paint < 0 ? 0 : model.under(p).face;
      }
    });
    writeFileSync(`fit-out/remold/mesh/${id}.${name}.bin`, Buffer.concat([Buffer.from(Uint32Array.of(n).buffer), Buffer.from(at.buffer), Buffer.from(tag.buffer)]));
    const { spec } = model;
    const parts = built.map((b) => b.parts.filter((x) => x !== 1).length).filter(Boolean).length;
    writeFileSync(`fit-out/remold/mesh/${id}.${name}.json`, JSON.stringify({ colors: spec.colors, plastic: spec.look.plastic, middle: spec.middle ?? [0, 0, 0], radius: model.radius, views: spec.views, core: spec.core, paint: !!spec.look.paint }));
    console.log(id, built.length, 'pieces', n, 'triangles', built.reduce((s, b) => s + b.stickersFrom / 3, 0), 'of them bodies', Math.round(performance.now() - t0), 'ms', parts ? `${parts} pieces with missing or split stickers` : '');
  } catch (e) {
    console.log(id, 'FAILED', (e as Error).stack?.split('\n').slice(0, 5).join(' | '));
  }
}
put(before);
}
