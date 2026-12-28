/**
 * npx vite-node tools/assorted/export.gen.ts <id,id…> [name] ['{"shift": 0.08, "moves": "U R2"}']
 * Writes an assorted puzzle's final meshes in the form tools/gridmods/layover.py and render.py read:
 * fit-out/gridmods/mesh/<id>.<name>.bin and .json. "shift" moves the body by so much against the cuts and the printed lines (a
 * deliberately wrong model), "swell" every cut outward, "moves" plays an algorithm first, "look.border" and the like replace a look's.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { INK, STAR, buildPieces } from '../../src/assorted/render/csg';
import type { Spec } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { type Surf, gap, grown } from '../../src/assorted/surface';
import { type Mat3, type Vec3, add, dot, mat3Mul, mat3Vec, scale } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const [, , which, name = 'right', change] = process.argv;
const c = change ? JSON.parse(change) : {};

function moved(s: Surf, by: Vec3): Surf {
  if (s.kind === 'plane') return { ...s, d: s.d + dot(s.n, by) };
  if (s.kind === 'ball') return { ...s, c: add(s.c, by) };
  if (s.kind === 'cylinder') return { ...s, q: add(s.q, by) };
  if (s.kind === 'join') return { ...s, parts: s.parts.map(([q, side]) => [moved(q, by), side] as const) };
  throw new Error(`A ${s.kind} cannot be moved`);
}
function changed(spec: Spec): Spec {
  const by: Vec3 = scale([1, -1, 1], c.shift ?? 0);
  const body = c.shift ? spec.body.map((f) => ({ ...f, s: moved(f.s, by), trim: f.trim?.map(([s, side]) => [moved(s, by), side] as const) })) : spec.body;
  // The shell is told from its cut by being the same object.
  const cuts = c.swell ? spec.cuts.map((q) => (q.s === spec.shell ? q : { ...q, s: grown(q.s, c.swell) })) : spec.cuts;
  const look = Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith('look.')).map(([k, v]) => [k.slice(5), v]));
  return { ...spec, body, cuts, look: { ...spec.look, ...look } } as Spec;
}

const wasm = await loadManifoldKernel();
mkdirSync('fit-out/gridmods/mesh', { recursive: true });
for (const id of which.split(',')) {
  const spec = changed(specOf(id as Parameters<typeof specOf>[0]));
  const model = new Model(spec);
  const pose: Mat3[] = model.pieces.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const state = State.solved(model);
  for (const move of c.moves ? parseSequence(model, c.moves) : []) {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`${id}: blocked`);
    for (const i of state.members(turn.grip)) pose[i] = mat3Mul(model.table.get(turn.rotId), pose[i]);
    state.apply(turn);
  }
  const pieces = model.core ? [...model.pieces, model.core] : model.pieces;
  const built = buildPieces(wasm, model, pieces);
  const n = built.reduce((s, b) => s + b.indices.length / 3, 0);
  const at = new Float32Array(9 * n);
  const tag = new Uint16Array(3 * n);
  const sides = new Map<string, number>();
  let t = 0;
  built.forEach((b, k) => {
    const m = pose[k] ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
    for (let i = 0; i < b.indices.length; i += 3, t++) {
      const paint = b.paint[b.indices[i]];
      const corners = [0, 1, 2].map((j) => [0, 1, 2].map((a) => b.positions[3 * b.indices[i + j] + a]) as unknown as Vec3);
      corners.forEach((p, j) => at.set(add(mat3Vec(m, p), spec.offset ?? [0, 0, 0]), 9 * t + 3 * j));
      let side = 0;
      let color = -1;
      if (paint >= 0 && paint !== STAR) {
        const mid = scale(add(add(corners[0], corners[1]), corners[2]), 1 / 3);
        let f = paint;
        if (paint >= INK) f = spec.body.map((q, j) => [Math.abs(gap(q.s, mid)), j] as const).sort((x, y) => x[0] - y[0])[0][1];
        color = paint >= INK ? paint - INK : spec.body[f].color;
        const key = `${f} ${color}`;
        if (!sides.has(key)) sides.set(key, sides.size + 1);
        side = sides.get(key)!;
      }
      tag.set([k, color + 2, side], 3 * t);
    }
  });
  writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.bin`, Buffer.concat([Buffer.from(Uint32Array.of(n).buffer), Buffer.from(at.buffer), Buffer.from(tag.buffer)]));
  let radius = 0;
  for (let i = 0; i < 3 * n; i++) radius = Math.max(radius, Math.hypot(at[3 * i], at[3 * i + 1], at[3 * i + 2]));
  writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.json`, JSON.stringify({ colors: spec.colors, plastic: spec.look.plastic, middle: [0, 0, 0], radius, views: spec.views, core: null, paint: spec.look.skin === 'paint' }));
  console.log(id, name, built.length, 'pieces', n, 'triangles', sides.size, 'sides', built.some((b) => b.faults) ? 'with split stickers' : '');
}
