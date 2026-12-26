/**
 * How well scrambles of each length mix: over many seeds, the share of the 14 cells off their home slot,
 * how many gears are out of line, and how many stickers are off their face. Writes fit-out/timur-gear-skewb/mixing.txt.
 *
 *   npx vitest run -c tools/timur-gear-skewb/vitest.config.ts mixing
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES } from '../../src/timurgearskewb/pieces';
import { scrambleMoves } from '../../src/timurgearskewb/scramble';
import { TimurGearSkewbState } from '../../src/timurgearskewb/state';

const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

it('measures mixing', () => {
  const lines: string[] = ['turns  cells off home  centres  corners  gears off  stickers off (of 54)'];
  for (const n of [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 60]) {
    let cells = 0, centres = 0, corners = 0, gears = 0, wrong = 0;
    const seeds = 400;
    for (let k = 0; k < seeds; k++) {
      const s = TimurGearSkewbState.solved();
      for (const m of scrambleMoves(rng(1000 + k * 7 + n), n)) s.apply(m);
      PIECES.forEach((p, i) => {
        const moved = p.rep.some((v, j) => Math.abs(v - s.point(i)[j]) > 1e-6);
        if (moved) {
          cells++;
          if (p.kind === 'centre') centres++;
          else corners++;
        }
      });
      for (let g = 0; g < 4; g++) if (s.gearSteps(g) % 6) gears++;
      wrong += s.wrongStickers();
    }
    lines.push(`${String(n).padStart(5)}  ${(cells / seeds / 14).toFixed(2).padStart(14)}  ${(centres / seeds / 6).toFixed(2).padStart(7)}  ${(corners / seeds / 8).toFixed(2).padStart(7)}  ${(gears / seeds / 4).toFixed(2).padStart(9)}  ${(wrong / seeds).toFixed(1).padStart(10)}`);
  }
  writeFileSync('fit-out/timur-gear-skewb/mixing.txt', lines.join('\n') + '\n');
});
