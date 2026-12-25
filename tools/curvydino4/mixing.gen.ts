/**
 * How well scrambles of different lengths mix. Writes fit-out/curvydino4/mixing.txt.
 *
 *   npx vitest run -c tools/curvydino4/vitest.config.ts mixing
 *
 * Pairs: two pieces whose stickers share a border on a face of the solved puzzle, by the kinds of the two. A pair is
 * still together when one rotation has carried both. A chunk is a set of pieces carried by one rotation.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { FACE_COUNT } from '../../src/curvydino4/geometry';
import { PIECES, PIECE_KINDS, type Piece, STICKER_COUNT } from '../../src/curvydino4/pieces';
import { scrambleMoves, seeded } from '../../src/curvydino4/scramble';
import { DinominxState } from '../../src/curvydino4/state';

const level = (p: Piece, a: number) => (p.outer.includes(a) ? 2 : p.inner.includes(a) ? 1 : 0);
/** Two pieces touch along a cut when they share a face and lie one layer apart at exactly one corner. */
const touch = (p: Piece, q: Piece): boolean => {
  if (!p.faces.some((f) => q.faces.includes(f))) return false;
  const differ = [...new Set([...p.outer, ...p.inner, ...q.outer, ...q.inner])].filter((a) => level(p, a) !== level(q, a));
  return differ.length === 1 && Math.abs(level(p, differ[0]) - level(q, differ[0])) === 1;
};
const pairs = PIECES.flatMap((p, i) => PIECES.slice(i + 1).flatMap((q, k) => (touch(p, q) ? [[i, i + 1 + k] as const] : [])));
const nameOf = ([i, j]: readonly [number, number]) => `${PIECES[i].kind}-${PIECES[j].kind}`;
const names = [...new Set(pairs.map(nameOf))];

it('measures the mixing', () => {
  const runs = 400;
  const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
  const rows = [`pairs: ${names.map((n) => `${n} ${pairs.filter((p) => nameOf(p) === n).length}`).join(', ')}`];
  for (const turns of [20, 40, 60, 80, 100, 120, 160, 240]) {
    let off = 0;
    let calmest = 0;
    let worstFace = 1;
    let chunk = 0;
    let worstChunk = 0;
    const home = PIECE_KINDS.map(() => 0);
    const together = new Map(names.map((n) => [n, 0]));
    for (let seed = 1; seed <= runs; seed++) {
      const s = DinominxState.solved();
      for (const m of scrambleMoves(seeded(seed * 7919 + turns), turns)) s.apply(m);
      off += s.wrongStickers() / STICKER_COUNT / runs;
      const wrong = new Array<number>(FACE_COUNT).fill(0);
      const sizes = new Map<number, number>();
      PIECES.forEach((p, i) => {
        for (const f of p.faces) if (p.kind !== 'core' && s.spot(i, f) !== f) wrong[s.spot(i, f)] += 1 / 25;
        if (s.poseIndex(i) === 0) home[PIECE_KINDS.indexOf(p.kind)] += 1 / runs / PIECES.filter((q) => q.kind === p.kind).length;
        sizes.set(s.poseIndex(i), (sizes.get(s.poseIndex(i)) ?? 0) + 1 / PIECES.length);
      });
      calmest += Math.min(...wrong) / runs;
      worstFace = Math.min(worstFace, ...wrong);
      chunk += Math.max(...sizes.values()) / runs;
      worstChunk = Math.max(worstChunk, ...sizes.values());
      for (const p of pairs) if (s.poseIndex(p[0]) === s.poseIndex(p[1])) together.set(nameOf(p), together.get(nameOf(p))! + 1 / runs);
    }
    rows.push(
      `${String(turns).padStart(3)} turns: stickers off ${pct(off)} | calmest face, stickers off: mean ${pct(calmest)}, worst ${pct(worstFace)} | ` +
        `largest chunk mean ${pct(chunk)}, worst ${pct(worstChunk)} | in place: ${PIECE_KINDS.map((k, i) => `${k} ${pct(home[i])}`).join(' ')} | ` +
        `still together: ${names.map((n) => `${n} ${pct(together.get(n)! / pairs.filter((p) => nameOf(p) === n).length)}`).join(' ')}`,
    );
  }
  mkdirSync('fit-out/curvydino4', { recursive: true });
  writeFileSync('fit-out/curvydino4/mixing.txt', rows.join('\n') + '\n');
});
