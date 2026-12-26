/**
 * What the panel's examples do, and the depth table's distribution.
 *
 *   npx vitest run -c tools/pyraminx/vitest.config.ts algs
 */

import { it } from 'vitest';
import { formatMove, parseSequence } from '../../src/pyraminx/notation';
import { PIECES } from '../../src/pyraminx/pieces';
import { tables } from '../../src/pyraminx/solver';
import { PyraminxState } from '../../src/pyraminx/state';

it('reports the examples', () => {
  for (const text of ["R' L R L'", "R U R' U'", "[R, U]", "L R U R' U' L'", "R' L R L' U L' U' L", "(R' L R L')3", "R U R' U R U R'"]) {
    const moves = parseSequence(text);
    const s = PyraminxState.solved();
    for (const m of moves) s.apply(m);
    const moved: Record<string, number> = {};
    const flipped: Record<string, number> = {};
    PIECES.forEach((p, i) => {
      if (s.poseIndex(i) === 0 || p.kind === 'core') return;
      const q = s.point(i);
      const away = Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6;
      const into = away ? moved : flipped;
      into[p.kind] = (into[p.kind] ?? 0) + 1;
    });
    let order = 1;
    const t = s.clone();
    while (!t.isSolved()) {
      for (const m of moves) t.apply(m);
      order++;
    }
    console.log(text.padEnd(22), 'moved', JSON.stringify(moved), 'turned in place', JSON.stringify(flipped), 'order', order, moves.map(formatMove).join(' '));
  }
  const start = performance.now();
  const { depth, reachable } = tables();
  console.log('table ms', Math.round(performance.now() - start));
  const hist = new Array(12).fill(0);
  for (const p of reachable) hist[depth[p]]++;
  console.log('distance distribution', hist.join(' '), 'total', hist.reduce((a, b) => a + b));
});
