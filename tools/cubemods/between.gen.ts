/** The cuts between two pieces: TRY="id: a b; id: a b" -> fit-out/cubemods/between.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { CubeModId } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { specOf } from '../../src/cubemods/specs';
it('between', () => writeFileSync('fit-out/cubemods/between.txt', env.TRY!.split(';').map((line) => {
  const [id, ab] = line.split(':').map((x) => x.trim()), m = new Model(specOf(id as CubeModId)), [a, b] = ab.split(' ').map(Number);
  return `${ab}: ` + m.spec.cuts.flatMap((c, i) => (m.pieces[a].sides[i] !== m.pieces[b].sides[i] ? [`cut ${i} ${JSON.stringify(c.s)} within ${JSON.stringify(c.within ?? [])} ${m.pieces[a].sides[i]}/${m.pieces[b].sides[i]}`] : [])).join(' ; ');
}).join('\n') + '\n'));
