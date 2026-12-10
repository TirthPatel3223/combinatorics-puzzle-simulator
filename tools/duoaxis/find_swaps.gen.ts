/**
 * Search for the scramble's "swap" sequences: short face-turn sequences after which every thin
 * layer can still turn, but at least one middle-layer edge has moved into the U or D layer (so its
 * two halves can then be pulled apart by a thin turn).
 *
 *   npx vitest run -c tools/duoaxis/vitest.config.ts find_swaps
 */
import { it } from 'vitest';
import { MECH_FACE_ORDER, ROTATIONS, faceRotation } from '../../src/duoaxis/geometry';
import { splitAxisOf, type Cell } from '../../src/duoaxis/pieces';
import { formatMove } from '../../src/duoaxis/notation';
import type { DuoMove } from '../../src/duoaxis/state';

const cells: Cell[] = [];
for (const a of [-1, 0, 1])
  for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if ([a, b, c].filter(Boolean).length >= 2) cells.push([a, b, c]);

const apply = (m: readonly number[], v: readonly number[]) =>
  [0, 1, 2].map((r) => Math.round(m[3 * r] * v[0] + m[3 * r + 1] * v[1] + m[3 * r + 2] * v[2]) + 0);

const moves: DuoMove[] = [];
for (const face of MECH_FACE_ORDER) for (const turns of [1, -1, 2] as const) moves.push({ face, depth: 0, turns });

/** For each move: where the content of cell i goes, and what its split axis becomes. */
const tables = moves.map((mv) => {
  const rot = ROTATIONS[faceRotation(mv.face, mv.turns)];
  const n = [0, 1, 2].map((k) => {
    const axis = mv.face === 'U' || mv.face === 'D' ? 0 : mv.face === 'R' || mv.face === 'L' ? 1 : 2;
    const sign = mv.face === 'U' || mv.face === 'L' || mv.face === 'B' ? -1 : 1;
    return k === axis ? sign : 0;
  });
  const dest = cells.map((c, i) => {
    if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] <= 0) return i;
    const to = apply(rot, c);
    return cells.findIndex((d) => d.join() === to.join());
  });
  const axisMap = cells.map((c) =>
    [0, 1, 2].map((a) => {
      if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] <= 0) return a;
      const e = [0, 1, 2].map((k) => (k === a ? 1 : 0));
      return apply(rot, e).findIndex((x) => x !== 0);
    }),
  );
  return { dest, axisMap };
});

const OUTER = cells.map((c) => c[0] !== 0);

/** Cell content: split axis (0..2) + 3 if the piece's home is a middle-layer edge. */
function search(start: number[], depth: number, wanted: number): { alg: number[]; lifted: number }[] {
  const key = (s: number[]) => s.reduce((acc, v) => acc * 6 + v, 0);
  const seen = new Set<number>([key(start)]);
  let frontier: { s: number[]; alg: number[] }[] = [{ s: start, alg: [] }];
  const found: { alg: number[]; lifted: number }[] = [];
  for (let d = 1; d <= depth && found.length < wanted; d++) {
    const next: { s: number[]; alg: number[] }[] = [];
    for (const node of frontier) {
      const last = node.alg.length ? moves[node.alg[node.alg.length - 1]].face : null;
      for (let m = 0; m < moves.length; m++) {
        if (moves[m].face === last) continue;
        const { dest, axisMap } = tables[m];
        const s = new Array<number>(cells.length);
        for (let i = 0; i < cells.length; i++) {
          const v = node.s[i];
          s[dest[i]] = axisMap[i][v % 3] + (v >= 3 ? 3 : 0);
        }
        const k = key(s);
        if (seen.has(k)) continue;
        seen.add(k);
        const alg = [...node.alg, m];
        let aligned = true;
        let lifted = 0;
        for (let i = 0; i < cells.length; i++) {
          if (!OUTER[i]) continue;
          if (s[i] % 3 !== 0) aligned = false;
          if (s[i] >= 3) lifted++;
        }
        if (aligned && lifted > 0) found.push({ alg, lifted });
        if (d < depth) next.push({ s, alg });
      }
    }
    frontier = next;
    console.log(`depth ${d}: ${seen.size} states, ${found.length} swaps`);
  }
  return found;
}

it('finds swap sequences', () => {
  const start = cells.map((c) => (c[0] === 0 ? splitAxisOf(c)! + 3 : 0));
  const found = search(start, 6, 400);
  const best = found.sort((a, b) => a.alg.length - b.alg.length || b.lifted - a.lifted);
  const seenShape = new Set<string>();
  const out: string[] = [];
  for (const f of best) {
    const shape = `${f.alg.length}:${f.lifted}`;
    const n = [...seenShape].filter((x) => x.startsWith(`${shape}:`)).length;
    if (n >= 12) continue;
    seenShape.add(`${shape}:${n}`);
    out.push(`${f.lifted}  ${f.alg.map((m) => formatMove(moves[m])).join(' ')}`);
  }
  console.log(out.join('\n'));
});
