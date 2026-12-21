/**
 * How far the scrambles mix, over 2000 seeds.
 *
 *   npx vitest run -c tools/pyraminx/vitest.config.ts mixing --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { PIECES } from '../../src/pyraminx/pieces';
import { scrambleMoves, seeded } from '../../src/pyraminx/scramble';
import { PyraminxState } from '../../src/pyraminx/state';
import { tables } from '../../src/pyraminx/solver';

it('measures the mixing', () => {
  let start = performance.now();
  tables();
  console.log('table ms', Math.round(performance.now() - start));
  const N = 2000;
  let wrong = 0;
  let edgesMoved = 0;
  let pieces = 0;
  let moves = 0;
  const touched = new Set<number>();
  start = performance.now();
  for (let seed = 1; seed <= N; seed++) {
    const s = PyraminxState.solved();
    const m = scrambleMoves(seeded(seed));
    moves += m.length;
    for (const move of m) s.apply(move);
    wrong += s.wrongStickers();
    PIECES.forEach((p, i) => {
      if (p.kind === 'core') return;
      if (s.poseIndex(i) !== 0) {
        pieces++;
        touched.add(i);
      }
      const q = s.point(i);
      if (p.kind === 'edge' && Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6) edgesMoved++;
    });
  }
  console.log('ms per scramble', ((performance.now() - start) / N).toFixed(2), 'moves', (moves / N).toFixed(2));
  console.log('stickers off their face', ((100 * wrong) / N / 36).toFixed(1), '%');
  console.log('pieces not as solved', ((100 * pieces) / N / 14).toFixed(1), '%; edges off their place', ((100 * edgesMoved) / N / 6).toFixed(1), '%; pieces ever touched', touched.size);
});
