/** Lists a puzzle's pieces: ONLY=id npx vitest run --config tools/cubemods/vitest.config.ts tools/cubemods/pieces.gen.ts -> fit-out/cubemods/pieces.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { CubeModId } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { kindsOf } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
it('pieces', () => {
  const m = new Model(specOf(env.ONLY as CubeModId));
  const k = kindsOf(m);
  writeFileSync('fit-out/cubemods/pieces.txt', m.pieces.map((p, i) => `${i} kind ${k[i]} faces ${p.faces} spots ${p.spots.length} at ${p.center.map((x) => x.toFixed(2))}${p.hidden ? ' hidden' : ''}${p.inner ? ' inner' : ''}`).join('\n'));
});
