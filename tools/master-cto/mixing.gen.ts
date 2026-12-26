/**
 * Measures Master CTO scramble mixing across sequence lengths over 1000 seeds.
 *
 *   npx vitest run -c tools/master-cto/vitest.config.ts mixing --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { PIECES, type PieceKind, STICKER_COUNT } from '../../src/mastercto/pieces';
import { scrambleMoves, seeded } from '../../src/mastercto/scramble';
import { MasterCtoState } from '../../src/mastercto/state';

it('measures the mixing', () => {
  const N = 1000;
  const kinds: PieceKind[] = ['tip', 'hub', 'wingEdge', 'midEdge', 'centre'];
  console.log('moves | stickers off % | tips, hubs, wingEdges, midEdges, centres off home %');
  for (const lines of [2, 3, 4, 5]) {
    let wrong = 0;
    const away: Partial<Record<PieceKind, number>> = {};
    for (let seed = 1; seed <= N; seed++) {
      const s = MasterCtoState.solved();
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
