/**
 * What short sequences do, by piece kind: used to choose and name the panel's examples.
 *
 *   npx vitest run -c tools/master-pyraminx/vitest.config.ts algs --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { parseSequence } from '../../src/masterpyraminx/notation';
import { PIECES } from '../../src/masterpyraminx/pieces';
import { MasterPyraminxState } from '../../src/masterpyraminx/state';

it('prints the effects', () => {
  console.log('cells', PIECES.length, ['tip', 'axial', 'midge', 'wing', 'centre', 'core'].map((k) => `${k}=${PIECES.filter((p) => p.kind === k).length}`).join(' '));
  const texts = ['[2U, 2R]', "[2U, 2R']", "[Uw, R']", '[2U, R]', '[3U, R]', '[U, R]', "[Uw, Rw]", "[3U, 2R]", "[3U, 3R]", '[2U, 3R]', "Rw' Lw Rw Lw'", "Rw Uw Rw' Uw", "R' L R L' U L' U' L", "[[R, U], 2L]", '[[2U, 2R], L]'];
  for (const text of texts) {
    const s = MasterPyraminxState.solved();
    for (const m of parseSequence(text)) s.apply(m);
    const moved: Record<string, number> = {};
    const turned: Record<string, number> = {};
    PIECES.forEach((p, i) => {
      if (p.kind === 'core' || s.poseIndex(i) === 0) return;
      const q = s.point(i);
      const away = Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6;
      const into = away ? moved : turned;
      into[p.kind] = (into[p.kind] ?? 0) + 1;
    });
    console.log(text.padEnd(22), 'moved', JSON.stringify(moved), 'turned', JSON.stringify(turned), 'wrong', s.wrongStickers());
  }
});
