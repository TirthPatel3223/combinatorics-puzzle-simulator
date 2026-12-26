/** Plays sequences (TRY="id: moves; id: moves") and says where they end. */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it('try', () => {
  const models = new Map<string, Model>();
  writeFileSync('fit-out/assorted/try.txt', env.TRY!.split(';').map((line) => {
    const [id, text] = line.split(':').map((x) => x.trim());
    if (!models.has(id)) models.set(id, new Model(specOf(id as AssortedId)));
    const model = models.get(id)!, st = State.solved(model);
    for (const [i, m] of parseSequence(model, text).entries()) { const t = resolveMove(st, m); if (!t || !st.apply(t)) return `${text} -> blocked or no such stop at move ${i + 1}`; }
    const still = stillest(st);
    return `${text} -> ${st.inShape() ? 'in shape' : 'out of shape'}, ${st.isSolved() ? 'solved' : `${model.pieces.filter((_, i) => st.orientation(i) !== still).length} pieces moved`}`;
  }).join('\n') + '\n');
});
