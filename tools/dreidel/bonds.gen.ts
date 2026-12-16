/**
 * How well a scramble separates pieces from their neighbours (bonds that survive), for the old
 * random-walk scramble, the algorithm scramble and a long random walk (the fully mixed floor).
 *
 *   npx vitest run -c tools/dreidel/vitest.config.ts bonds --reporter=verbose
 */
import { it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { bondsKept, solvedBonds } from '../../src/dreidel/bonds';
import { CORNERS, LAYER_TURNS } from '../../src/dreidel/geometry';
import { turnFor } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { generateScramble } from '../../src/dreidel/scramble';
import { DreidelState } from '../../src/dreidel/state';

const model = buildModel();
const bonds = solvedBonds(model);

function walk(rnd: () => number, n: number, corner120Only: boolean, shift: number): DreidelState {
  const st = DreidelState.solved(model);
  for (let k = 0; k < n; k++) {
    const corner = rnd() < 0.35;
    const dir = rnd() < 0.5 ? 1 : -1;
    if (corner) {
      const c = CORNERS[Math.floor(rnd() * 8)];
      st.apply(turnFor(c.turn, dir, corner120Only || k < n - shift ? 120 : 60));
    } else st.apply(turnFor(LAYER_TURNS[Math.floor(rnd() * 9)], dir, 90));
  }
  return st;
}

it('counts bonds', () => {
  console.log('BONDS total', bonds.length, 'within a unit', bonds.filter((b) => b.sameUnit).length);
  const rows: Array<[string, (s: number) => DreidelState]> = [
    ['old scramble (20 shape-keeping + 12 shifting random turns)', (s) => walk(mulberry32(s), 32, false, 12)],
    ['algorithm scramble', (s) => { const st = DreidelState.solved(model); for (const t of generateScramble(model, mulberry32(s)).turns) st.apply(t); return st; }],
    ['random walk, 500 moves (floor)', (s) => walk(mulberry32(s), 500, false, 500)],
  ];
  for (const [name, make] of rows) {
    let all = 0, unit = 0; const n = 30;
    for (let s = 1; s <= n; s++) { const k = bondsKept(bonds, make(s * 53)); all += k.all; unit += k.unit; }
    console.log(`BONDS ${name}: kept ${(all / n).toFixed(1)} of ${bonds.length}, within units ${(unit / n).toFixed(1)}`);
  }
}, 300000);
