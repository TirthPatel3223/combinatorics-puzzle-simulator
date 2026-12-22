/**
 * How far scrambles of different lengths mix, over 4000 seeds each.
 *
 *   npx vitest run -c tools/master-pyraminx/vitest.config.ts mixing --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { PIECES, type PieceKind } from '../../src/masterpyraminx/pieces';
import { scrambleMoves, seeded } from '../../src/masterpyraminx/scramble';
import { MasterPyraminxState } from '../../src/masterpyraminx/state';

it('measures the mixing', () => {
  const N = 4000;
  const kinds: PieceKind[] = ['midge', 'wing', 'centre'];
  console.log('layer turns | stickers off % | midges, wings, centres off their place %  (random: 71.9 | 83.3, 91.7, 75.0)');
  for (const length of [10, 15, 20, 25, 30, 35, 40, 50, 60]) {
    let wrong = 0;
    const away: Partial<Record<PieceKind, number>> = {};
    for (let seed = 1; seed <= N; seed++) {
      const s = MasterPyraminxState.solved();
      for (const move of scrambleMoves(seeded(seed * 2654435761), length)) s.apply(move);
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        const q = s.point(i);
        if (Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6) away[p.kind] = (away[p.kind] ?? 0) + 1;
      });
    }
    const share = kinds.map((k) => ((100 * (away[k] ?? 0)) / N / PIECES.filter((p) => p.kind === k).length).toFixed(1));
    console.log(String(length).padStart(11), '|', ((100 * wrong) / N / 64).toFixed(1).padStart(14), '|', share.join(', '));
  }
});
