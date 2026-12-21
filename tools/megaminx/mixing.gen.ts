/**
 * How far the random face-turn scramble mixes, by number of lines: over many seeds, the share of stickers
 * off their face (the centres never move, so a random state has 11/12 of the other 120 off: 83.3%), the
 * share of edges and corners off their home slot, and how long building one takes.
 *
 *   npx vitest run -c tools/megaminx/vitest.config.ts mixing   (writes fit-out/megaminx/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES, STICKER_COUNT } from '../../src/megaminx/pieces';
import { MOVES_PER_LINE, scrambleLines, seeded } from '../../src/megaminx/scramble';
import { MegaminxState } from '../../src/megaminx/state';

it('mixing', () => {
  const runs = 200;
  const rows: string[] = [];
  for (const lines of [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20]) {
    const off = { edge: 0, corner: 0 };
    let wrong = 0;
    let ms = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const t = performance.now();
      const s = MegaminxState.solved();
      for (const m of scrambleLines(seeded(seed * 7 + lines), lines).flat()) s.apply(m);
      ms += performance.now() - t;
      wrong += s.wrongStickers() / STICKER_COUNT / runs;
      for (const [kind, n] of [['edge', 30], ['corner', 20]] as const) {
        let moved = 0;
        PIECES.forEach((p, i) => {
          if (p.kind !== kind) return;
          const a = s.point(i);
          if (Math.hypot(a[0] - p.rep[0], a[1] - p.rep[1], a[2] - p.rep[2]) > 1e-6) moved++;
        });
        off[kind] += moved / n / runs;
      }
    }
    rows.push(
      `${String(lines).padStart(2)} lines (${lines * MOVES_PER_LINE} turns): stickers off ${(wrong * 100).toFixed(1)}%  ` +
        `edges off slot ${(off.edge * 100).toFixed(1)}%  corners ${(off.corner * 100).toFixed(1)}%  build+apply ${(ms / runs).toFixed(3)} ms`,
    );
  }
  mkdirSync('fit-out/megaminx', { recursive: true });
  writeFileSync('fit-out/megaminx/mixing.txt', rows.join('\n') + '\n');
  console.log(rows.join('\n'));
});
