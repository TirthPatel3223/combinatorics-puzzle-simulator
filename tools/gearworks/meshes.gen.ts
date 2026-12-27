/** Writes the final meshes at rest for layover.py: fit-out/gearworks/mesh-<id>.json (triangles of bodies and stickers, with colours). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { GEARWORKS } from '../../src/gearworks/ids';
import { buildGeometry } from '../../src/gearworks/render/solids';
import { colourOf, specOf } from '../../src/gearworks/specs';
import { mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

it('meshes', async () => {
  const wasm = await loadManifoldKernel();
  mkdirSync('fit-out/gearworks', { recursive: true });
  for (const { id } of GEARWORKS) {
    const spec = specOf(id);
    const k = spec.machine();
    const geo = buildGeometry(wasm, spec, null);
    const out = k.bodies.map((b) => {
      const { m, at = [0, 0, 0] } = k.place(k.solved(), b.id);
      const put = (p: Float32Array) => Array.from({ length: p.length }, (_, i) => (i % 3 ? [] : mat3Vec(m, [p[i], p[i + 1], p[i + 2]]).map((v, c) => +(v + at[c]).toFixed(4)))).flat();
      const g = geo[b.part];
      return { part: b.part, p: put(g.pick.positions), t: Array.from(g.pick.indices), s: g.stickers.map((s) => ({ p: put(s.positions), t: Array.from(s.indices), c: colourOf(spec.look, mat3Vec(m, s.normal)) })) };
    });
    writeFileSync(`fit-out/gearworks/mesh-${id}.json`, JSON.stringify(out));
  }
});
