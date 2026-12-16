/**
 * How far the WCA scramble mixes: over many seeds, the share of stickers off their face (best of the 60 ways of
 * holding the puzzle, so a random state is well under 11/12 too), the share of each kind of piece off its home slot, and how long building one takes.
 *
 *   npx vitest run -c tools/megaminx/vitest.config.ts mixing   (writes fit-out/megaminx/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES, STICKER_COUNT } from '../../src/megaminx/pieces';
import { scrambleLines, seeded } from '../../src/megaminx/scramble';
import { MegaminxState } from '../../src/megaminx/state';

it('mixing', () => {
  const runs = 200;
  const off = { centre: 0, edge: 0, corner: 0 };
  let wrong = 0;
  let ms = 0;
  const byLines: number[] = [];
  for (let lines = 1; lines <= 8; lines++) {
    let w = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = MegaminxState.solved();
      for (const m of scrambleLines(seeded(seed * 7 + lines), lines).flat()) s.apply(m);
      w += s.wrongStickers() / STICKER_COUNT;
    }
    byLines.push(w / 100);
  }
  for (let seed = 1; seed <= runs; seed++) {
    const t = performance.now();
    const s = MegaminxState.solved();
    for (const m of scrambleLines(seeded(seed)).flat()) s.apply(m);
    ms += performance.now() - t;
    wrong += s.wrongStickers() / STICKER_COUNT;
    for (const [kind, n] of [['centre', 12], ['edge', 30], ['corner', 20]] as const) {
      let moved = 0;
      PIECES.forEach((p, i) => {
        if (p.kind !== kind) return;
        const a = s.point(i);
        if (Math.hypot(a[0] - p.rep[0], a[1] - p.rep[1], a[2] - p.rep[2]) > 1e-6) moved++;
      });
      off[kind] += moved / n;
    }
  }
  mkdirSync('fit-out/megaminx', { recursive: true });
  writeFileSync(
    'fit-out/megaminx/mixing.txt',
    [
      `${runs} scrambles of 7 lines (77 turns)`,
      `stickers off their face (best way of holding the puzzle): ${((wrong / runs) * 100).toFixed(1)}%`,
      `off home slot: centres ${((off.centre / runs) * 100).toFixed(1)}%, edges ${((off.edge / runs) * 100).toFixed(1)}%, corners ${((off.corner / runs) * 100).toFixed(1)}%`,
      `build + apply 77 moves: ${(ms / runs).toFixed(3)} ms`,
      `stickers off their face by number of lines (1..8): ${byLines.map((v) => (v * 100).toFixed(1)).join(', ')}`,
    ].join('\n'),
  );
});
