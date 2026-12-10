/**
 * How well a scramble mixes, against a very long random walk. For each kind of piece: the share still
 * in its solved place; plus the share of stickers showing their own face's colour, and of neighbouring
 * sticker pairs on a face that still match (a long random walk gives the floor for both).
 *
 *   npx vitest run -c tools/grilles2/vitest.config.ts mixing --disableConsoleIntercept
 */
import { it } from 'vitest';
import { CORNERS, FACE_NORMAL, ALL_MOVES, type Move } from '../../src/grilles2/geometry';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/grilles2/pieces';
import { scrambleMoves } from '../../src/grilles2/scramble';
import { GrillesState } from '../../src/grilles2/state';
import { dot, distance, mat3Vec, type Vec3 } from '../../src/puzzle/vec';

const KIND = ['corner', 'sliver', 'tall', 'wedge', 'diagonal'];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Sticker positions of the solved puzzle: (piece, face normal, a point). */
const STICKERS = PIECES.flatMap((p, i) => p.colors.map((f) => ({ piece: i, n: FACE_NORMAL[f] })));

function measure(moves: readonly Move[]) {
  const s = GrillesState.solved();
  for (const m of moves) s.apply(m);
  const home: Record<string, [number, number]> = {};
  for (let i = 0; i < PIECE_COUNT; i++) {
    const k = KIND[PIECES[i].shape];
    if (!k) continue;
    home[k] ??= [0, 0];
    home[k][1]++;
    if (distance(s.point(i), PIECES[i].rep) < 1e-6) home[k][0]++;
  }
  // stickers as they are now: where (piece point), which face they show, which colour
  const now = STICKERS.map((st) => ({
    at: s.point(st.piece),
    shows: mat3Vec(s.pose(st.piece), st.n),
    colour: st.n,
  }));
  const own = now.filter((x) => dot(x.shows, x.colour) > 0.5).length / now.length;
  let pairs = 0;
  let same = 0;
  for (let a = 0; a < now.length; a++) {
    for (let b = a + 1; b < now.length; b++) {
      if (dot(now[a].shows, now[b].shows) < 0.5 || distance(now[a].at as Vec3, now[b].at as Vec3) > 0.45) continue;
      pairs++;
      if (dot(now[a].colour, now[b].colour) > 0.5) same++;
    }
  }
  return { home: Object.fromEntries(Object.entries(home).map(([k, [h, n]]) => [k, h / n])), own, same: same / pairs };
}

function average(label: string, make: (r: () => number) => Move[], runs = 60) {
  const sum: Record<string, number> = {};
  let length = 0;
  for (let k = 0; k < runs; k++) {
    const moves = make(rng(1000 + k * 7919));
    length += moves.length;
    const m = measure(moves);
    for (const [key, v] of Object.entries({ ...m.home, own: m.own, same: m.same })) sum[key] = (sum[key] ?? 0) + v;
  }
  console.log(label.padEnd(26), `turns ${(length / runs).toFixed(0).padStart(4)}`,
    Object.entries(sum).map(([k, v]) => `${k} ${(v / runs).toFixed(3)}`).join('  '));
}

it('mixing', () => {
  void CORNERS;
  const uniform = (n: number) => (r: () => number) => Array.from({ length: n }, () => ALL_MOVES[Math.floor(r() * ALL_MOVES.length)]);
  average('random walk (reference)', uniform(3000), 20);
  for (const n of [40, 80, 120, 200]) average(`uniform random ${n}`, uniform(n));
  average('app scramble', (r) => scrambleMoves(r));
});
