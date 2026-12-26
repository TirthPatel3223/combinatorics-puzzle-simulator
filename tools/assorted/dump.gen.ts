/** Lists a puzzle's pieces: ONLY=id -> fit-out/assorted/dump.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { specOf } from '../../src/assorted/specs';
it('dump', () => {
  const m = new Model(specOf(env.ONLY as AssortedId));
  writeFileSync('fit-out/assorted/dump.txt', m.pieces.map((p, i) => `${i} faces ${p.faces.join('')} n ${p.spots.length} hull ${p.hull.length} at ${p.center.map((x) => x.toFixed(2)).join(' ')} sides ${p.sides.map((s) => (s ? (s > 0 ? '+' : '-') : '0')).join('')}`).join('\n') + '\n');
});
