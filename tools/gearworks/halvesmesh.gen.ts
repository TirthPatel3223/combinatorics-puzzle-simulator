/** The final meshes of the Gear Orbits, solved, and of the bandaged ones also in the pattern of a photo, for halves_layover.py and orbit_layover.py:
 * npx vitest run --config tools/gearworks/vitest.config.ts halvesmesh */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { GearworkId } from '../../src/gearworks/ids';
import { type Move, applyAll } from '../../src/gearworks/machine';
import { parseAlgorithm } from '../../src/gearworks/notation';
import { buildGeometry } from '../../src/gearworks/render/solids';
import { colourOf, specOf } from '../../src/gearworks/specs';
import { mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

it('meshes', async () => {
  const wasm = await loadManifoldKernel();
  mkdirSync('fit-out/gearworks', { recursive: true });
  for (const [id, pattern] of [['sam-gear-orbit-cube', ''], ['sam-gear-orbit-city-cube', ''], ['sam-gear-orbit-bandaged-2', 'R2 L2 U2 D2'], ['sam-gear-orbit-bandaged-4', 'R2 L2 F2 B2']] as [GearworkId, string][]) {
    const spec = specOf(id);
    const k = spec.machine();
    const geo = buildGeometry(wasm, spec);
    for (const [name, alg] of [['solved', ''], ['pattern', pattern]]) {
      if (name === 'pattern' && !alg) continue;
      const s = applyAll(k, k.solved(), parseAlgorithm(k, alg) as Move[]);
      const out = k.bodies.flatMap((b) => {
        const { m, at = [0, 0, 0] } = k.place(s, b.id);
        const home = k.place(k.solved(), b.id).m;
        return geo[b.part].stickers.map((q) => ({
          part: b.part, c: colourOf(spec.look, mat3Vec(home, q.normal)), n: mat3Vec(m, q.normal), t: Array.from(q.indices),
          p: Array.from({ length: q.positions.length }, (_, i) => (i % 3 ? [] : mat3Vec(m, [q.positions[i], q.positions[i + 1], q.positions[i + 2]]).map((v, c) => +(v + at[c]).toFixed(4)))).flat(),
        }));
      });
      writeFileSync(`fit-out/gearworks/${id}-${name}.json`, JSON.stringify(out));
    }
  }
});
