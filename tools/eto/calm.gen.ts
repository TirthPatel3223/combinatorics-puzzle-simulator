import { it } from 'vitest';
import { calmestSide, measure } from '../../src/eto/mixing';
import { etoModel } from '../../src/eto/pieces';
import { generateScramble } from '../../src/eto/scramble';
/** The calmest side of finished scrambles, seeds FROM to FROM + N: small chunks do not rule out a side left whole. */
const FROM = Number(process.env.FROM ?? 9000);
const N = Number(process.env.N ?? 12);
it('calm', () => {
  const model = etoModel();
  for (let seed = FROM; seed < FROM + N; seed++) {
    const t0 = performance.now();
    const { state, turns } = generateScramble(model, seed);
    const m = measure(state);
    const pairs = [...m.byKind].map(([k, [a, b]]) => `${k}=${(a / b).toFixed(3)}`).join(' ');
    console.log(`row side=${calmestSide(state).toFixed(3)} chunk=${m.chunk.toFixed(3)} colour=${m.calmestFace.toFixed(3)} out=${state.protruding()} moves=${turns.length} free=${state.freeGrips().length} ms=${(performance.now() - t0).toFixed(0)} ${pairs}`);
  }
});
