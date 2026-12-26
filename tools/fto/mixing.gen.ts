/**
 * Measures FTO scramble mixing across sequence lengths over 2000 seeds.
 *
 *   npx vitest run -c tools/fto/vitest.config.ts mixing --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { PIECES, type PieceKind, STICKER_COUNT } from '../../src/fto/pieces';
import { scrambleMoves, seeded } from '../../src/fto/scramble';
import { FtoState } from '../../src/fto/state';

it('measures the mixing', () => {
  const N = 2000;
  const kinds: PieceKind[] = ['corner', 'edge', 'centre'];
  console.log('moves | stickers off % | corners, edges, centres off home %  (random: 75.0 | 83.3, 91.7, 91.7)');
  for (const length of [10, 15, 20, 25, 30, 35, 40, 50]) {
    let wrong = 0;
    const away: Partial<Record<PieceKind, number>> = {};
    for (let seed = 1; seed <= N; seed++) {
      const s = FtoState.solved();
      for (const move of scrambleMoves(seeded(seed * 2654435761), Math.ceil(length / 10)).slice(0, length)) {
        s.apply(move);
      }
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        const q = s.point(i);
        if (Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6) away[p.kind] = (away[p.kind] ?? 0) + 1;
      });
    }
    const share = kinds.map((k) => ((100 * (away[k] ?? 0)) / N / PIECES.filter((p) => p.kind === k).length).toFixed(1));
    console.log(String(length).padStart(5), '|', ((100 * wrong) / N / STICKER_COUNT).toFixed(1).padStart(14), '|', share.join(', '));
  }
});
