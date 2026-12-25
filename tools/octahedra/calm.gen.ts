/**
 * The plainest face and the pairs still together after the scramble the app gives, next to 300 turns, which stand for
 * chance; and whether anything was ever blocked or out of shape on the way.
 */
import { it } from 'vitest';
import { measure } from '../../src/octahedra/mixing';
import { octaModel } from '../../src/octahedra/pieces';
import { defaultScramble, generateScramble } from '../../src/octahedra/scramble';
import { OCTA_SPECS, type OctaId } from '../../src/octahedra/specs';
import { OctaState } from '../../src/octahedra/state';

const N = Number(process.env.N ?? 200);
for (const id of Object.keys(OCTA_SPECS) as OctaId[]) {
  it.concurrent(id, async () => {
    const model = octaModel(id);
    const app = defaultScramble(model);
    for (const turns of [app.turns, 300]) {
      let [plain, plainest, together, worst, blocked, bent] = [0, 0, 0, 0, 0, 0];
      const n = turns === 300 ? N / 4 : N;
      for (let seed = 0; seed < n; seed++) {
        const r = generateScramble(model, 70_000 + seed, { ...app, turns });
        const m = measure(r.state);
        plain += m.calmestFace / n;
        plainest = Math.max(plainest, m.calmestFace);
        together += m.together / n;
        worst = Math.max(worst, m.together);
        if (turns === app.turns && seed < 10) {
          const s = OctaState.solved(model);
          for (const t of r.turns) {
            s.apply(t);
            if (s.freeGrips().length < model.grips.length) blocked++;
            if (!s.isShape()) bent++;
          }
        }
      }
      console.log(`row ${id} ${turns} turns: plainest face mean ${plain.toFixed(2)} worst ${plainest.toFixed(2)}; pairs together mean ${together.toFixed(3)} worst ${worst.toFixed(3)}; blocked ${blocked}, out of shape ${bent}`);
    }
  });
}
