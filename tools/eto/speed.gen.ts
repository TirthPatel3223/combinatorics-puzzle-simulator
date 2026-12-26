import { it } from 'vitest';
import { etoModel } from '../../src/eto/pieces';
import { SCRAMBLE, generateScramble } from '../../src/eto/scramble';
/** Time to build scrambles, the first one cold as in a fresh worker. */
it('speed', () => {
  const t = performance.now();
  const model = etoModel();
  console.log(`row model ${(performance.now() - t).toFixed(0)} ms`);
  for (const [seed, jumble] of [[1, SCRAMBLE.jumble], [2, SCRAMBLE.jumble], [9001, SCRAMBLE.jumble], [9005, SCRAMBLE.jumble], [5, 0]]) {
    const t0 = performance.now();
    generateScramble(model, seed, { ...SCRAMBLE, jumble });
    console.log(`row seed ${seed} walk ${jumble}: ${(performance.now() - t0).toFixed(0)} ms`);
  }
});
