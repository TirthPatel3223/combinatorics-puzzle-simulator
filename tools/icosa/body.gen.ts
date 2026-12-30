/** Does every body come out whole?  ONLY=id npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/body.gen.ts --disable-console-intercept */
import { it } from 'vitest';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { Model } from '../../src/icosa/model';
import { SPECS } from '../../src/icosa/specs';
import { type BuiltShape, buildShapes } from '../../src/icosa/render/csg';
import { cutDistance, depth } from '../../src/icosa/solid';

function volume(b: BuiltShape, verts = b.bodyVerts): number {
  let v = 0; const p = b.positions; const q = b.indices;
  for (let i = 0; i < q.length; i += 3) { if (q[i] >= verts) continue; const [a, c, d] = [3 * q[i], 3 * q[i + 1], 3 * q[i + 2]]; v += (p[a] * (p[c + 1] * p[d + 2] - p[c + 2] * p[d + 1]) - p[a + 1] * (p[c] * p[d + 2] - p[c + 2] * p[d]) + p[a + 2] * (p[c] * p[d + 1] - p[c + 1] * p[d])) / 6; }
  return v;
}
it('bodies', async () => {
  const wasm = await Module(); wasm.setup();
  for (const s of SPECS.filter((q) => !env.ONLY || env.ONLY.split(',').includes(q.id))) {
    const m = new Model(s); const t = performance.now(); const round = buildShapes(wasm, m); const ms = performance.now() - t; const sharp = buildShapes(wasm, m, false);
    // What the shell between core and surface should hold.
    let shell = 0; const f0 = s.solid.faces; f0.forEach((f) => { let a = 0; for (let i = 1; i + 1 < f.corners.length; i++) { const [p, q, r] = [f.corners[0], f.corners[i], f.corners[i + 1]]; a += Math.abs(p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; } shell += a; }); if (s.solid.ball) shell = (4 / 3) * Math.PI * s.solid.radius ** 3; shell -= (4 / 3) * Math.PI * s.core ** 3;
    const all = sharp.reduce((x, b, i) => x + volume(b) * m.shapes[i].count, 0);
    // Points of the bodies on the wrong side of their own cuts.
    let wrong = 0; let out = 0;
    sharp.forEach((b, i) => { const sh = m.shapes[i]; for (let k = 0; k < 3 * b.bodyVerts; k += 3) { const p: [number, number, number] = [b.positions[k], b.positions[k + 1], b.positions[k + 2]]; if (!sh.cap && !sh.buried && !sh.knob) { for (const w of sh.inside) if (cutDistance(m.walls[w].surface, m.walls[w].a, p) > 2e-3) wrong++; for (const w of sh.outside) if (cutDistance(m.walls[w].surface, m.walls[w].a, p) < -2e-3) wrong++; } if (depth(s.solid, p) > 1.003) out++; } });
    console.log(`${s.id}: ${ms.toFixed(0)} ms, filled ${(100 * all / shell).toFixed(1)}% of the shell, wrong side ${wrong}, outside ${out}, sticker faults ${round.map((b) => b.faults).join('')}\n   ${sharp.map((b, i) => `${m.shapes[i].name}:${(1e4 * volume(b)).toFixed(1)}>${(1e4 * volume(round[i])).toFixed(1)}`).join(' ')}`);
  }
}, 200000);
