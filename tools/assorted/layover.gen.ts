/**
 * Writes the app's final meshes for layover.py: fit-out/assorted/mesh/<id>.json. `wrong` is the same puzzle with every cut
 * moved by 0.05 units, to show that the layover tells a wrong model from the right one.
 *   ONLY=id,id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { rotationByAngle } from '../../src/curvy/orient';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { State } from '../../src/assorted/state';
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
/** Where the pieces are on a photo flagged "!after=U R2:5": moves, or a layer turned by some degrees clockwise. */
function posed(model: Model, text: string): number[][] {
  const at: Mat3[] = model.pieces.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  let st = State.solved(model);
  for (const word of text.split(' ')) {
    const [name, by] = word.split(':');
    if (by) {
      const g = model.gripNamed(name), m = rotationByAngle(model.spec.grips[g].axis, (-Number(by) * Math.PI) / 180);
      for (const i of st.members(g)) at[i] = mat3Mul(m, at[i]);
      continue;
    }
    for (const move of parseSequence(model, name)) {
      const turn = resolveMove(st, move);
      if (!turn) throw new Error(`${model.spec.id}: ${name} is blocked`);
      const m = model.table.get(turn.rotId);
      for (const i of st.members(turn.grip)) at[i] = mat3Mul(m, at[i]);
      st.apply(turn);
    }
  }
  return at.map((m) => [...m]);
}
const PHOTOS = JSON.parse(readFileSync('tools/assorted/photos.json', 'utf8')) as Record<string, string[]>;
const wrong = (s: Spec): Spec => ({ ...s, cuts: s.cuts.map((c) => ({ ...c, s: grown(c.s, 0.05) })) });
mkdirSync(env.MESH ?? 'fit-out/assorted/mesh', { recursive: true });
it.each(ASSORTED.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  const own = specOf(id);
  // BORDER tries another width of the black border.
  const s = env.BORDER && own.look.border ? { ...own, look: { ...own.look, border: Number(env.BORDER), corner: Number(env.BORDER) * 0.85 } } : own;
  writeFileSync(`${env.MESH ?? 'fit-out/assorted/mesh'}/${id}.json`, JSON.stringify({ poses: Object.fromEntries((PHOTOS[id] ?? []).flatMap((a) => { const after = /!after=([^!]*)/.exec(a)?.[1]; return after ? [[a, posed(new Model(s), after)]] : []; })), group: s.group, colors: s.body.map((f) => s.colors[f.color]), kinds: kindsOf(new Model(s)), right: await dump(s), wrong: env.BORDER ? null : await dump(wrong(s)).catch(() => null) }));
});
