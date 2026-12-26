/**
 * Measures CTO scramble mixing across sequence lengths over 2000 seeds.
 *
 *   npx vitest run -c tools/cto/vitest.config.ts mixing --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { PIECES, type PieceKind, STICKER_COUNT } from '../../src/cto/pieces';
import { scrambleMoves, seeded } from '../../src/cto/scramble';
import { CtoState } from '../../src/cto/state';

it('measures the mixing', () => {
  const N = 2000;
  const kinds: PieceKind[] = ['tip', 'hub', 'edge'];
  console.log('moves | stickers off % | tips, hubs (misoriented), edges off home %');
  for (const lines of [1, 2, 3, 4]) {
    let wrong = 0;
    const away: Partial<Record<PieceKind, number>> = {};
    for (let seed = 1; seed <= N; seed++) {
      const s = CtoState.solved();
      for (const move of scrambleMoves(seeded(seed * 2654435761), lines)) {
        s.apply(move);
      }
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        if (s.poseIndex(i) !== 0) away[p.kind] = (away[p.kind] ?? 0) + 1;
      });
    }
    const share = kinds.map((k) => ((100 * (away[k] ?? 0)) / N / PIECES.filter((p) => p.kind === k).length).toFixed(1));
    console.log(String(lines * 10).padStart(5), '|', ((100 * wrong) / N / STICKER_COUNT).toFixed(1).padStart(14), '|', share.join(', '));
  }
});
