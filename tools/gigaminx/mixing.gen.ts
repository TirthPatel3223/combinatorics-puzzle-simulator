/**
 * How far the random face-turn scramble mixes, by number of lines: over many seeds, the share of stickers
 * off their face with the puzzle held whichever of its 60 ways makes that fewest, per piece kind, and how
 * long building one takes. Face turns never move a centre piece off its face, so only edges, wings and
 * corners mix (a random state of those has 11/12 of their 240 stickers off: 71% of all 372).
 *
 *   npx vitest run -c tools/gigaminx/vitest.config.ts mixing   (writes fit-out/gigaminx/mixing.txt)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { mat3Vec } from '../../src/puzzle/vec';
import { FACES, GROUP, GROUP_SIZE, faceOfPoint } from '../../src/gigaminx/geometry';
import { PIECES, PIECE_KINDS, type PieceKind, STICKER_COUNT } from '../../src/gigaminx/pieces';
import { MOVES_PER_LINE, scrambleLines, seeded } from '../../src/gigaminx/scramble';
import { GigaminxState } from '../../src/gigaminx/state';

/** Share of stickers off their face per kind, under the holding that makes the total fewest. */
function offByKind(s: GigaminxState): Record<PieceKind | 'all', number> {
  let best = { r: 0, right: -1 };
  for (let r = 0; r < GROUP_SIZE; r++) {
    let right = 0;
    PIECES.forEach((p, i) => {
      for (const st of p.stickers) {
        if (faceOfPoint(mat3Vec(s.pose(i), FACES[st.face].n)) === faceOfPoint(mat3Vec(GROUP[r], FACES[st.face].n))) right++;
      }
    });
    if (right > best.right) best = { r, right };
  }
  const out = { all: 1 - best.right / STICKER_COUNT } as Record<PieceKind | 'all', number>;
  for (const kind of PIECE_KINDS) {
    let n = 0;
    let wrong = 0;
    PIECES.forEach((p, i) => {
      if (p.kind !== kind) return;
      for (const st of p.stickers) {
        n++;
        if (faceOfPoint(mat3Vec(s.pose(i), FACES[st.face].n)) !== faceOfPoint(mat3Vec(GROUP[best.r], FACES[st.face].n))) wrong++;
      }
    });
    out[kind] = wrong / n;
  }
  return out;
}

it('mixing', () => {
  const seeds = 40;
  const rows: string[] = [];
  for (const lines of [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30]) {
    const sum: Record<string, number> = {};
    let ms = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const t = performance.now();
      const s = GigaminxState.solved();
      for (const m of scrambleLines(seeded(seed * 31 + lines), lines).flat()) s.apply(m);
      ms += performance.now() - t;
      for (const [k, v] of Object.entries(offByKind(s))) sum[k] = (sum[k] ?? 0) + v / seeds;
    }
    rows.push(
      `${String(lines).padStart(2)} lines (${lines * MOVES_PER_LINE} turns): off ${(sum.all * 100).toFixed(1)}%  ` +
        PIECE_KINDS.map((k) => `${k} ${(sum[k] * 100).toFixed(0)}`).join(' ') +
        `  build+apply ${(ms / seeds).toFixed(2)} ms`,
    );
  }
  mkdirSync('fit-out/gigaminx', { recursive: true });
  writeFileSync('fit-out/gigaminx/mixing.txt', rows.join('\n') + '\n');
  console.log(rows.join('\n'));
});
