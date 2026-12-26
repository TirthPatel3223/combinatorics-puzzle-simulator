/** Per kind, how many pieces are home after a sequence, at best over the solid's rotations: TRY="id: moves; ..." -> fit-out/assorted/homes.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { kindsOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { length, mat3Vec, sub } from '../../src/puzzle/vec';
it('homes', () => writeFileSync('fit-out/assorted/homes.txt', env.TRY!.split(';').map((line) => {
  const [id, text] = line.split(':').map((x) => x.trim()), m = new Model(specOf(id as AssortedId)), k = kindsOf(m), st = State.solved(m);
  for (const x of parseSequence(m, text)) st.apply(resolveMove(st, x)!, false);
  const per = m.spec.group.map((g) => [...new Set(k)].map((q) => m.pieces.filter((p, i) => k[i] === q && length(sub(mat3Vec(g, mat3Vec(st.matrix(i), p.center)), p.center)) < 1e-3).length));
  return `${text}: in shape ${st.inShape()}, home at best ${per.sort((a, b) => b.reduce((x, y) => x + y) - a.reduce((x, y) => x + y))[0].join('/')}, most edges home ${Math.max(...per.map((p) => p[p.length - 1]))}`;
}).join('\n') + '\n'));
