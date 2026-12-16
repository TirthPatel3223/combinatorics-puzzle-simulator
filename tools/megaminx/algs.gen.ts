/**
 * Finds short algorithms on the engine itself: commutators [A, B] and conjugated commutators
 * [A, B C B'] that move only a few pieces, to use as the panel's examples.
 *
 *   npx vitest run -c tools/megaminx/vitest.config.ts algs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { FACE_COUNT, FACES, type Move, adjacent } from '../../src/megaminx/geometry';
import { formatMove, invertSequence } from '../../src/megaminx/notation';
import { PIECES } from '../../src/megaminx/pieces';
import { MegaminxState } from '../../src/megaminx/state';
import { faceOfPoint } from '../../src/megaminx/geometry';
import { mat3Vec } from '../../src/puzzle/vec';

/** Pieces with a sticker off its face, by kind. */
function changed(moves: Move[]): string {
  const s = MegaminxState.solved();
  for (const m of moves) s.apply(m);
  const c = { centre: 0, edge: 0, corner: 0 };
  PIECES.forEach((p, i) => {
    if (p.kind === 'core') return;
    const r = s.pose(i);
    if (p.stickers.some((st) => faceOfPoint(mat3Vec(r, FACES[st.face].n)) !== st.face) || p.kind !== 'centre' && s.point(i).some((v, k) => Math.abs(v - p.rep[k]) > 1e-6)) c[p.kind]++;
  });
  return `${c.corner}c ${c.edge}e ${c.centre}m`;
}

const turns: Move[] = [];
for (let f = 0; f < FACE_COUNT; f++) for (const k of [1, -1, 2, -2]) turns.push({ face: f, k, bulk: false });
const inv = (m: Move): Move => ({ ...m, k: -m.k });

it('search', () => {
  const found = new Map<string, string>();
  const note = (moves: Move[]) => {
    const key = changed(moves);
    if (!/^(\d+)c (\d+)e 0m$/.test(key)) return;
    const [c, e] = key.split(' ').map((x) => parseInt(x));
    if (c + e > 8 || c + e === 0) return;
    if (!found.has(key) || found.get(key)!.length > moves.length * 3) found.set(key, moves.map(formatMove).join(' '));
  };
  for (const a of turns) for (const b of turns) {
    if (a.face === b.face || !adjacent(a.face, b.face)) continue;
    note([a, b, inv(a), inv(b)]);
    for (const c of turns) {
      if (c.face === b.face) continue;
      note([a, b, c, inv(b), inv(a), inv(c)]);
      note([a, b, c, inv(a), inv(b), inv(c)]);
    }
  }
  for (const y of turns) for (const z of turns) {
    if (y.face === z.face || !adjacent(y.face, z.face)) continue;
    const comm = [y, z, inv(y), inv(z)];
    for (const a of turns) {
      if (a.face === y.face || a.face === z.face) continue;
      note([a, ...comm, inv(a)]);
      for (const b of turns) {
        if (b.face === a.face) continue;
        note([b, a, ...comm, inv(a), inv(b)]);
      }
    }
  }
  mkdirSync('fit-out/megaminx', { recursive: true });
  writeFileSync('fit-out/megaminx/algs.txt', [...found].sort().map(([k, v]) => `${k} | ${v}`).join('\n'));
});
