/** The model's stickers as triangles in space, for the photo checks: node_modules/.bin/vitest run --config tools/timur-gear-skewb/vitest.config.ts export */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { BODIES, bodyMatrix } from '../../src/timurgearskewb/bodies';
import { faceOf } from '../../src/timurgearskewb/geometry';
import { parseAlgorithm, type Move } from '../../src/timurgearskewb/notation';
import { buildSkewbGeometry } from '../../src/timurgearskewb/render/solids';
import { TimurGearSkewbState } from '../../src/timurgearskewb/state';

const FAMILY = { prongedGear: 'pronged', prongedCarrier: 'tab', tall: 'cap', sun: 'sun', centreCarrier: 'block' } as const;
it('exports the stickers', async () => {
  const geo = buildSkewbGeometry(await loadManifoldKernel(), null);
  const out: Record<string, unknown[]> = {};
  for (const alg of ['', 'UFR', "UFR'", '(UFR)3']) {
    const s = TimurGearSkewbState.solved().applyAll(parseAlgorithm(alg) as Move[]);
    out[alg] = BODIES.flatMap((b) => {
      const m = bodyMatrix(s, b);
      return geo[b.part].stickers.map((st) => ({
        family: FAMILY[b.part], piece: b.piece, color: faceOf(mat3Vec(b.home, st.normal)), normal: mat3Vec(m, st.normal), axis: mat3Vec(m, b.part.startsWith('pronged') ? [1, 1, 1] : [0, 0, 1]),
        points: Array.from({ length: st.positions.length / 3 }, (_, i) => mat3Vec(m, [st.positions[3 * i], st.positions[3 * i + 1], st.positions[3 * i + 2]])),
        triangles: [...st.indices],
      }));
    });
  }
  mkdirSync('fit-out/timur-gear-skewb', { recursive: true });
  writeFileSync('fit-out/timur-gear-skewb/stickers.json', JSON.stringify(out));
});
