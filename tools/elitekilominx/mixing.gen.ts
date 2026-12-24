/**
 * How far the random face and slice scramble mixes, by number of lines: over many seeds, the share of
 * the 540 stickers off their face (with the puzzle held the best way) and the share of each stickered
 * orbit no longer in its solved pose.
 *
 *   npx vitest run -c tools/elitekilominx/vitest.config.ts mixing   (writes fit-out/elite-kilominx/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { COUNT, PIECES, STICKERED_KINDS, STICKER_COUNT } from '../../src/elitekilominx/pieces';
import { MOVES_PER_LINE, scrambleLines, seeded } from '../../src/elitekilominx/scramble';
import { EliteKilominxState } from '../../src/elitekilominx/state';

it('mixing', () => {
  const runs = 200;
  const rows: string[] = [];
  for (const lines of [2, 4, 6, 8, 10, 12, 14, 16, 20, 30]) {
    let wrong = 0;
    const moved = STICKERED_KINDS.map(() => 0);
    for (let seed = 1; seed <= runs; seed++) {
      const s = EliteKilominxState.solved();
      for (const m of scrambleLines(seeded(seed * 7 + lines), lines).flat()) s.apply(m);
      wrong += s.wrongStickers() / STICKER_COUNT / runs;
      PIECES.forEach((p, i) => {
        const k = STICKERED_KINDS.indexOf(p.kind);
        if (k >= 0 && s.poseIndex(i) !== 0) moved[k] += 1 / COUNT[p.kind] / runs;
      });
    }
    rows.push(
      `${String(lines).padStart(2)} lines (${lines * MOVES_PER_LINE} turns): stickers off ${(wrong * 100).toFixed(1)}%  ` +
        STICKERED_KINDS.map((k, i) => `${k} ${(moved[i] * 100).toFixed(1)}%`).join('  '),
    );
  }
  mkdirSync('fit-out/elite-kilominx', { recursive: true });
  writeFileSync('fit-out/elite-kilominx/mixing.txt', rows.join('\n') + '\n');
});
