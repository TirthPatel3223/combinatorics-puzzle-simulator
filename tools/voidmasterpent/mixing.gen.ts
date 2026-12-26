/**
 * How far a scramble of n random turns mixes, over 200 seeds. The numbers set TIMING.scrambleMoves.
 *
 *   npx vitest run -c tools/voidmasterpent/vitest.config.ts mixing --disableConsoleIntercept
 *
 * Per length: the share of pieces of each kind away from their home slot; stickers off their face; for
 * each KIND of neighbouring pair (two pieces that share a cut face) the share still together as solved;
 * the largest connected chunk still intact; and the calmest side (the face with the most stickers still
 * right), mean and worst.
 */
import { it } from 'vitest';
import { FACES, FACE_COUNT, GROUP, faceOfPoint } from '../../src/voidmasterpent/geometry';
import { PIECES, PIECE_COUNT, PIECE_KINDS } from '../../src/voidmasterpent/pieces';
import { scrambleMoves, seeded } from '../../src/voidmasterpent/scramble';
import { VoidMasterPentState } from '../../src/voidmasterpent/state';
import { mat3Vec } from '../../src/puzzle/vec';

const key = (v: readonly number[]) => v.map((x) => Math.round(x * 1e4) + 0).join(',');
/** Pairs of pieces with a whole cut face in common, on the surface. */
const PAIRS: [number, number][] = [];
for (let i = 0; i < PIECE_COUNT; i++) {
  for (let j = i + 1; j < PIECE_COUNT; j++) {
    const shared = PIECES[i].stickers.some((a) =>
      PIECES[j].stickers.some((b) => {
        if (a.face !== b.face) return false;
        const other = new Set(b.polygon.map(key));
        return a.polygon.filter((v) => other.has(key(v))).length === 2;
      }),
    );
    if (shared) PAIRS.push([i, j]);
  }
}
const pairKind = ([i, j]: [number, number]) => `${PIECES[i].kind}-${PIECES[j].kind}`;
const PAIR_KINDS = [...new Set(PAIRS.map(pairKind))];

it('measures mixing', () => {
  const runs = 200;
  console.log('pairs', PAIR_KINDS.map((k) => `${k} ${PAIRS.filter((p) => pairKind(p) === k).length}`).join(', '));
  for (const length of [10, 20, 30, 40, 60, 80, 100, 140]) {
    const off = PIECE_KINDS.map(() => 0);
    const together = PAIR_KINDS.map(() => 0);
    let wrong = 0;
    let chunk = 0;
    let worstChunk = 0;
    let calm = 0;
    let worstCalm = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const s = VoidMasterPentState.solved();
      for (const m of scrambleMoves(seeded(seed * 7919), length)) s.apply(m);
      PIECE_KINDS.forEach((k, n) => {
        const all = PIECES.map((_, i) => i).filter((i) => PIECES[i].kind === k);
        off[n] += all.filter((i) => Math.hypot(...PIECES[i].rep.map((x, a) => x - s.point(i)[a])) > 1e-6).length / all.length;
      });
      wrong += s.wrongStickers() / 180;
      // two neighbours are still together when both have been turned by the same rotation
      const joined = PAIRS.filter(([i, j]) => s.poseIndex(i) === s.poseIndex(j));
      PAIR_KINDS.forEach((k, n) => {
        together[n] += joined.filter((p) => pairKind(p) === k).length / PAIRS.filter((p) => pairKind(p) === k).length;
      });
      const root = PIECES.map((_, i) => i);
      const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
      for (const [i, j] of joined) root[find(i)] = find(j);
      const sizes = new Map<number, number>();
      for (let i = 0; i < PIECE_COUNT; i++) sizes.set(find(i), (sizes.get(find(i)) ?? 0) + 1);
      const largest = Math.max(...sizes.values()) / PIECE_COUNT;
      chunk += largest;
      worstChunk = Math.max(worstChunk, largest);
      // the calmest side: the largest share of one face's open stickers that show one colour
      const seen = Array.from({ length: FACE_COUNT }, () => new Int16Array(FACE_COUNT));
      PIECES.forEach((p, i) => {
        if (p.kind === 'centre') return;
        for (const sticker of p.stickers) {
          const g = GROUP[s.poseIndex(i)];
          seen[faceOfPoint(mat3Vec(g, FACES[sticker.face].n))][sticker.face]++;
        }
      });
      const calmest = Math.max(...seen.map((row) => Math.max(...row) / 15));
      calm += calmest;
      worstCalm = Math.max(worstCalm, calmest);
    }
    const pc = (v: number) => (100 * v).toFixed(1);
    console.log(
      `${length} turns: off home ${PIECE_KINDS.map((k, n) => `${k} ${pc(off[n] / runs)}`).join(' ')} | stickers off ${pc(wrong / runs)}` +
        ` | together ${PAIR_KINDS.map((k, n) => `${k} ${pc(together[n] / runs)}`).join(' ')}` +
        ` | chunk ${pc(chunk / runs)} (worst ${pc(worstChunk)}) | calmest side ${pc(calm / runs)} (worst ${pc(worstCalm)})`,
    );
  }
});
