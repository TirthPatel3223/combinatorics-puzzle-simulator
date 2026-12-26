/** Which layers are free after a sequence: TRY="id: moves; id: moves" -> fit-out/assorted/after.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it('after', () => writeFileSync('fit-out/assorted/after.txt', env.TRY!.split(';').map((line) => {
  const [id, text] = line.split(':').map((x) => x.trim()), m = new Model(specOf(id as AssortedId)), st = State.solved(m), { grips } = m.spec;
  for (const [i, x] of parseSequence(m, text).entries()) { const t = resolveMove(st, x); if (!t || !st.apply(t)) return `${text} blocked at ${i + 1}`; }
  return `${text || 'solved'} -> together ${[...new Set(m.pieces.map((_, i) => st.orientation(i)))].map((o) => m.pieces.flatMap((_, i) => (st.orientation(i) === o ? [i] : [])).join(',')).join(' / ')} | free ${st.free().map((g) => grips[g].name)} | blocked ${grips.flatMap((g, i) => (st.canTurn(i) ? [] : [`${g.name}:${st.blockers(i)}`])).join(' ')}`;
}).join('\n') + '\n'));
