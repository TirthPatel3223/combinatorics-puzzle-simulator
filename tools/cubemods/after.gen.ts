/** Which layers are free after a sequence: TRY="id: moves; id: moves" -> fit-out/cubemods/after.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { CubeModId } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { parseSequence, resolveMove } from '../../src/cubemods/notation';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it('after', () => writeFileSync('fit-out/cubemods/after.txt', env.TRY!.split(';').map((line) => {
  const [id, text] = line.split(':').map((x) => x.trim()), m = new Model(specOf(id as CubeModId)), st = State.solved(m), { grips } = m.spec;
  for (const [i, x] of parseSequence(m, text).entries()) { const t = resolveMove(st, x); if (!t || !st.apply(t)) return `${text} blocked at ${i + 1}`; }
  return `${text || 'solved'} -> together ${[...new Set(m.pieces.map((_, i) => st.orientation(i)))].map((o) => m.pieces.flatMap((_, i) => (st.orientation(i) === o ? [i] : [])).join(',')).join(' / ')} | free ${st.free().map((g) => grips[g].name)} | blocked ${grips.flatMap((g, i) => (st.canTurn(i) ? [] : [`${g.name}:${st.blockers(i)}`])).join(' ')}`;
}).join('\n') + '\n'));
