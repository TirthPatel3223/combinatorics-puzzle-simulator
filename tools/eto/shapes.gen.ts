import { it } from 'vitest';
import { calmestSide, measure } from '../../src/eto/mixing';
import { etoModel } from '../../src/eto/pieces';
import { generateScramble } from '../../src/eto/scramble';
import type { EtoState } from '../../src/eto/state';
import { mat3Vec } from '../../src/puzzle/vec';
/** Do scrambles end in different outlines? Outlines are equal when a rotation of the whole puzzle maps one onto the other. */
const model = etoModel();
function outline(s: EtoState): string {
  const at = model.pieces.slice(0, model.surface).map((p, i) => [p.kind, mat3Vec(s.matrix(i), p.centroid)] as const);
  return model.group.map((g) => at.map(([k, c]) => k + mat3Vec(g, c).map((x) => Math.round(x * 1e4) + 0).join()).sort().join('|')).sort()[0];
}
it('shapes', () => {
  const from = Number(process.env.FROM ?? 0);
  for (let seed = from; seed < from + Number(process.env.N ?? 15); seed++) {
    const { state } = generateScramble(model, seed);
    let h = 7;
    for (const c of outline(state)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
    console.log(`row ${h} chunk ${measure(state).chunk.toFixed(2)} side ${calmestSide(state).toFixed(2)}`);
  }
});
