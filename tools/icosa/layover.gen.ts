/**
 * Writes the app's final sticker outlines for tools/icosa/layover.py: fit-out/icosa/mesh/<id>.json. `wrong` is the same
 * puzzle with every cut moved by 0.05 units, to show that the layover tells a wrong model from the right one.
 *   ONLY=id,id npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { V } from '../../src/icosa/frame';
import { Model } from '../../src/icosa/model';
import { type BuiltShape, buildShapes } from '../../src/icosa/render/csg';
import { flowerGeometry } from '../../src/icosa/render/flower';
import { grown } from '../../src/icosa/solid';
import type { PuzzleSpec } from '../../src/icosa/spec';
import { SPECS } from '../../src/icosa/specs';
import { type Vec3, cross, dot, length, mat3Vec, normalize, sub } from '../../src/puzzle/vec';

const round = (p: Vec3) => p.map((x) => +x.toFixed(4));
const at = (b: BuiltShape, i: number): Vec3 => [b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]];
/** The rims of the part of a sticker that faces outwards, grouped by height so that a cap is kept apart from a face. */
function rims(b: BuiltShape, from: number, to: number, n: Vec3, ball = 0): Vec3[][] {
  const net = new Map<string, Map<string, number>>(); const pts = new Map<string, Vec3>(); const k = (p: Vec3) => p.map((x) => Math.round(x * 1e5)).join();
  const add = (x: string, y: string, by: number) => { if (!net.has(x)) net.set(x, new Map()); const m = net.get(x)!; m.set(y, (m.get(y) ?? 0) + by); };
  for (let i = 0; i < b.indices.length; i += 3) {
    const t = [b.indices[i], b.indices[i + 1], b.indices[i + 2]]; if (t[0] < from || t[0] >= to) continue;
    const p = t.map((q) => at(b, q)); const c = cross(sub(p[1], p[0]), sub(p[2], p[0])); if (ball ? p.some((q) => length(q) < ball) : length(c) < 1e-12 || dot(normalize(c), n) < 0.35) continue;
    for (let e = 0; e < 3; e++) { const [x, y] = [p[e], p[(e + 1) % 3]]; const [a, d] = [k(x), k(y)]; if (a === d) continue; pts.set(a, x); pts.set(d, y); add(a, d, 1); add(d, a, -1); }
  }
  // Each edge that is left over in one direction, as often as it is: together they always close.
  const out: Vec3[][] = [];
  for (const [a, m] of net) while ([...m.values()].some((v) => v > 0)) {
    const loop: Vec3[] = [];
    for (let q = a; ; ) { const s = net.get(q)!; const f = [...s].find(([, v]) => v > 0)?.[0]; if (f === undefined) break; s.set(f, s.get(f)! - 1); loop.push(pts.get(f)!); q = f; }
    if (loop.length > 2) out.push(loop);
  }
  return out;
}
async function dump(spec: PuzzleSpec) {
  const wasm = await Module(); wasm.setup(); const m = new Model(spec); const built = buildShapes(wasm, m, false); const { faces } = spec.solid;
  const loops = built.map((b, s) => b.stickers.map(([f, t], k) => rims(b, f, t, faces[m.shapes[s].faces[k]].n, spec.solid.ball ? spec.solid.radius : 0)));
  const stickers = m.pieces.flatMap((p) => loops[p.shape].map((ls, k) => { const n = mat3Vec(p.orientation, faces[m.shapes[p.shape].faces[k]].n); const face = faces.findIndex((f) => dot(f.n, n) > 1 - 1e-6); return { face: face < 0 ? p.colors[k] : face, family: `${m.shapes[p.shape].name}`, loops: ls.map((l) => l.map((q) => round(mat3Vec(p.orientation, q)))) }; }));
  const flowers = !m.flowers ? [] : m.axes.map((x, i) => { const g = flowerGeometry(m, i); const pos = g.getAttribute('position').array; const col = g.getAttribute('color').array; const black = [col[0], col[1], col[2]].join(); const tri: { p: number[][]; on: boolean }[] = []; for (let k = 0; k < pos.length; k += 9) { const p = [0, 3, 6].map((o) => [pos[k + o], pos[k + o + 1], pos[k + o + 2]] as Vec3); if (dot(cross(sub(p[1], p[0]), sub(p[2], p[0])), x.a) > 1e-9) tri.push({ p: p.map(round), on: [col[k], col[k + 1], col[k + 2]].join() !== black }); } return { a: x.a, d: 1, tri }; });
  return { faces: faces.map((f) => ({ n: f.n, d: f.d, corners: f.corners.map(round) })), stickers, flowers, cap: spec.flowers?.cap ?? null, grip: spec.grip?.height ?? null, corners: spec.flowers ? [...new Map(faces.flatMap((f) => f.corners).map((c) => [round(c).join(), round(c)])).values()] : [] };
}
const wrong = (s: PuzzleSpec, by: number): PuzzleSpec => ({ ...s, families: s.families.map((f) => ({ ...f, cuts: f.cuts.map((c) => (s.solid.ball && c.kind === 'cone' ? { ...c, w: c.w + by } : grown(c, by))) })),
  // Traced outlines do not follow the cuts: shrink them towards the middle of the face instead.
  ...(s.traced ? { traced: { ...s.traced, bird: s.traced.bird.map(([x, y]) => [x * 0.88, y * 0.88] as const), claws: s.traced.claws.map((c) => c.map(([x, y]) => [x * 0.88, y * 0.88] as const)) } } : {}) });
it('exports', async () => {
  mkdirSync('fit-out/icosa/mesh', { recursive: true });
  for (const s of SPECS.filter((q) => !env.ONLY || env.ONLY.split(',').includes(q.id))) {
    let bad = null;
    for (const by of [-0.05, 0.05, -0.03, 0.03]) { try { bad = await dump(wrong(s, by)); console.log(s.id, 'wrong by', by); break; } catch (e) { console.log(s.id, by, String(e).slice(0, 100)); } }
    writeFileSync(`fit-out/icosa/mesh/${s.id}.json`, JSON.stringify({ axes: V.map((v) => v.a), right: await dump(s), wrong: bad }));
  }
});
