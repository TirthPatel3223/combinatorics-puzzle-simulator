/**
 * How far the random face-and-slice scramble mixes, by number of lines: over many seeds, the share of stickers
 * off their face (the caps never leave theirs, so a random state has 11/12 of the other 960 off: 90.5% of
 * all 972), per piece kind, and how long building one takes.
 *
 *   npx vitest run -c tools/kilominx8/vitest.config.ts mixing   (writes fit-out/kilominx-8x8/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES, PIECE_KINDS, type PieceKind, STICKER_COUNT, isStickered } from '../../src/kilominx8/pieces';
import { MOVES_PER_LINE, scrambleLines, seeded } from '../../src/kilominx8/scramble';
import { Kilominx8State } from '../../src/kilominx8/state';

const KINDS = PIECE_KINDS.filter((k) => isStickered(k) && k !== 'cap');

/** Share of stickers off their face per kind. */
function offByKind(s: Kilominx8State): Record<PieceKind | 'all', number> {
  const out = { all: s.wrongStickers() / STICKER_COUNT } as Record<PieceKind | 'all', number>;
  for (const kind of KINDS) {
    const off = PIECES.flatMap((p, i) => (p.kind === kind ? p.stickers.map((f) => s.spot(i, f) !== f) : []));
    out[kind] = off.filter(Boolean).length / off.length;
  }
  return out;
}

it('mixing', () => {
  const seeds = 40;
  const rows: string[] = [];
  for (const lines of [8, 16, 20, 24, 28, 32, 40, 48, 60, 100]) {
    const sum: Record<string, number> = {};
    let ms = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const t = performance.now();
      const s = Kilominx8State.solved();
      for (const m of scrambleLines(seeded(seed * 31 + lines), lines).flat()) s.apply(m);
      ms += performance.now() - t;
      for (const [k, v] of Object.entries(offByKind(s))) sum[k] = (sum[k] ?? 0) + v / seeds;
    }
    rows.push(
      `${String(lines).padStart(2)} lines (${lines * MOVES_PER_LINE} turns): off ${(sum.all * 100).toFixed(1)}%  ` +
        KINDS.map((k) => `${k} ${(sum[k] * 100).toFixed(0)}`).join(' ') +
        `  build+apply ${(ms / seeds).toFixed(2)} ms`,
    );
  }
  mkdirSync('fit-out/kilominx-8x8', { recursive: true });
  writeFileSync('fit-out/kilominx-8x8/mixing.txt', rows.join('\n') + '\n');
  console.log(rows.join('\n'));
});
