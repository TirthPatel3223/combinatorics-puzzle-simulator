/**
 * Measures Master FTO scramble mixing across sequence lengths over 1000 seeds.
 *
 *   npx vitest run -c tools/master-fto/vitest.config.ts mixing --silent=false --disableConsoleIntercept
 */

import { it } from 'vitest';
import { PIECES, type PieceKind, STICKER_COUNT } from '../../src/masterfto/pieces';
import { scrambleMoves, seeded } from '../../src/masterfto/scramble';
import { MasterFtoState } from '../../src/masterfto/state';

it('measures the mixing', () => {
  const N = 1000;
  const kinds: PieceKind[] = ['corner', 'edge', 'tipCentre', 'wingCentre', 'midCentre'];
  console.log(
    'moves | stickers off % | corners, edges, tips, wings, mids off home %  (random: 75.0 | 83.3, 91.7, 91.7, 91.7, 75.0)',
  );
  for (const length of [20, 30, 40, 50, 60, 70]) {
    let wrong = 0;
    const away: Partial<Record<PieceKind, number>> = {};
    for (let seed = 1; seed <= N; seed++) {
      const s = MasterFtoState.solved();
      for (const move of scrambleMoves(seeded(seed * 2654435761), Math.ceil(length / 10)).slice(0, length)) {
        s.apply(move);
      }
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        const q = s.point(i);
        if (Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6) {
          away[p.kind] = (away[p.kind] ?? 0) + 1;
        }
      });
    }
    const share = kinds.map((k) =>
      ((100 * (away[k] ?? 0)) / N / PIECES.filter((p) => p.kind === k).length).toFixed(1),
    );
    console.log(String(length).padStart(5), '|', ((100 * wrong) / N / STICKER_COUNT).toFixed(1).padStart(14), '|', share.join(', '));
  }
});
