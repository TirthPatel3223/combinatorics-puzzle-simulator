/**
 * How far the random face and slice scramble mixes, by number of lines: over many seeds, the share of
 * the 240 stickers off their face (with the puzzle held the best way) and the share of each stickered
 * orbit no longer in its solved pose.
 *
 *   npx vitest run -c tools/masterkilominx/vitest.config.ts mixing   (writes fit-out/master-kilominx/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { COUNT, PIECES, STICKER_COUNT } from '../../src/masterkilominx/pieces';
import { MOVES_PER_LINE, scrambleLines, seeded } from '../../src/masterkilominx/scramble';
import { MasterKilominxState } from '../../src/masterkilominx/state';

it('mixing', () => {
  const runs = 500;
  const rows: string[] = [];
  const kinds = ['corner', 'wing', 'centre'] as const;
  for (const lines of [1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20]) {
    let wrong = 0;
    const moved = [0, 0, 0];
    for (let seed = 1; seed <= runs; seed++) {
      const s = MasterKilominxState.solved();
      for (const m of scrambleLines(seeded(seed * 7 + lines), lines).flat()) s.apply(m);
      wrong += s.wrongStickers() / STICKER_COUNT / runs;
      PIECES.forEach((p, i) => {
        const k = kinds.indexOf(p.kind as (typeof kinds)[number]);
        if (k >= 0 && s.poseIndex(i) !== 0) moved[k] += 1 / COUNT[p.kind] / runs;
      });
    }
    rows.push(
      `${String(lines).padStart(2)} lines (${lines * MOVES_PER_LINE} turns): stickers off ${(wrong * 100).toFixed(1)}%  ` +
        kinds.map((k, i) => `${k}s moved ${(moved[i] * 100).toFixed(1)}%`).join('  '),
    );
  }
  mkdirSync('fit-out/master-kilominx', { recursive: true });
  writeFileSync('fit-out/master-kilominx/mixing.txt', rows.join('\n') + '\n');
});
