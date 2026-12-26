/**
 * How far the random face-turn scramble mixes, by number of lines: over many seeds, the share of the 60
 * stickers off their face (with the puzzle held the best way), the share of the 20 corners off their home
 * slot and of those in place but twisted, and how long building one takes.
 *
 *   npx vitest run -c tools/kilominx/vitest.config.ts mixing   (writes fit-out/kilominx/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { COUNT, PIECES, STICKER_COUNT } from '../../src/kilominx/pieces';
import { MOVES_PER_LINE, scrambleLines, seeded } from '../../src/kilominx/scramble';
import { KilominxState } from '../../src/kilominx/state';

it('mixing', () => {
  const runs = 500;
  const rows: string[] = [];
  for (const lines of [1, 2, 3, 4, 5, 6, 8, 10, 15, 20]) {
    let wrong = 0;
    let moved = 0;
    let twisted = 0;
    let ms = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const t = performance.now();
      const s = KilominxState.solved();
      for (const m of scrambleLines(seeded(seed * 7 + lines), lines).flat()) s.apply(m);
      ms += performance.now() - t;
      wrong += s.wrongStickers() / STICKER_COUNT / runs;
      PIECES.forEach((p, i) => {
        if (p.kind !== 'corner') return;
        const home = s.layers(i).sort((a, b) => a - b).join() === p.layers.join();
        if (!home) moved += 1 / COUNT.corner / runs;
        else if (s.spot(i, p.layers[0]) !== p.layers[0]) twisted += 1 / COUNT.corner / runs;
      });
    }
    rows.push(
      `${String(lines).padStart(2)} lines (${lines * MOVES_PER_LINE} turns): stickers off ${(wrong * 100).toFixed(1)}%  ` +
        `corners off slot ${(moved * 100).toFixed(1)}%  home but twisted ${(twisted * 100).toFixed(1)}%  ` +
        `build+apply ${(ms / runs).toFixed(3)} ms`,
    );
  }
  mkdirSync('fit-out/kilominx', { recursive: true });
  writeFileSync('fit-out/kilominx/mixing.txt', rows.join('\n') + '\n');
});
