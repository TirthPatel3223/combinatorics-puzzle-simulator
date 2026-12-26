/** Plays sequences (TRY="id: moves; id: moves") and says where they end. */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { CubeModId } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { parseSequence, resolveMove } from '../../src/cubemods/notation';
import { stillest } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it('try', () => {
  const models = new Map<string, Model>();
  writeFileSync('fit-out/cubemods/try.txt', env.TRY!.split(';').map((line) => {
    const [id, text] = line.split(':').map((x) => x.trim());
    if (!models.has(id)) models.set(id, new Model(specOf(id as CubeModId)));
    const model = models.get(id)!, st = State.solved(model);
    for (const [i, m] of parseSequence(model, text).entries()) { const t = resolveMove(st, m); if (!t || !st.apply(t)) return `${text} -> blocked or no such stop at move ${i + 1}`; }
    const still = stillest(st);
    return `${text} -> ${st.inShape() ? 'in shape' : 'out of shape'}, ${st.isSolved() ? 'solved' : `${model.pieces.filter((_, i) => st.orientation(i) !== still).length} pieces moved`}`;
  }).join('\n') + '\n');
});
