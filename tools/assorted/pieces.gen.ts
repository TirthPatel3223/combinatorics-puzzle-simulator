/** Lists a puzzle's pieces: ONLY=id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/pieces.gen.ts -> fit-out/assorted/pieces.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { kindsOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
it('pieces', () => {
  const m = new Model(specOf(env.ONLY as AssortedId));
  const k = kindsOf(m);
  writeFileSync('fit-out/assorted/pieces.txt', m.pieces.map((p, i) => `${i} kind ${k[i]} faces ${p.faces} spots ${p.spots.length} at ${p.center.map((x) => x.toFixed(2))}${p.hidden ? ' hidden' : ''}${p.inner ? ' inner' : ''}`).join('\n'));
});
