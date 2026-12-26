/**
 * Builds public/rungs/cto.json directly from our CtoState engine.
 *
 *   npx vitest run -c tools/cto/vitest.config.ts rungs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { FACES, GROUP, type Move, VERTEX_NAMES } from '../../src/cto/geometry';
import { parseSequence } from '../../src/cto/notation';
import { PIECES } from '../../src/cto/pieces';
import { seeded } from '../../src/cto/scramble';
import { CtoState } from '../../src/cto/state';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const SURFACE = PIECES.map((p, idx) => ({ p, idx })).filter(({ p }) => p.stickers.length > 0);
const N = SURFACE.length; // 24

const motions = GROUP.map((m) => {
  const m4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  const q = new THREE.Quaternion().setFromRotationMatrix(m4);
  if (q.w < 0 || (Math.abs(q.w) < 1e-9 && (q.x < 0 || (q.x === 0 && q.y < 0)))) q.set(-q.x, -q.y, -q.z, -q.w);
  return [q.x, q.y, q.z, q.w, 0, 0, 0].map((v) => Math.round(v * 1e5) / 1e5 + 0);
});

// Kinds: 0: tip (6), 1: hub (6), 2: edge (12)
const kindOf = SURFACE.map(({ p }) => (p.kind === 'tip' ? 0 : p.kind === 'hub' ? 1 : 2));

const stickers = SURFACE.map(({ p }) =>
  p.stickers.map((s) => {
    const c = s.polygon.reduce<Vec3>((a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3], [0, 0, 0]);
    const n = FACES[s.face].n;
    return [c[0], c[1], c[2], n[0], n[1], n[2], s.face].map((v, i) => (i < 6 ? Math.round(v * 1e4) / 1e4 + 0 : v));
  }),
);

const sameColor = (s: CtoState, surfaceIdx: number): boolean => {
  const { p, idx } = SURFACE[surfaceIdx];
  const m = s.pose(idx);
  return p.stickers.every((st) => dot(mat3Vec(m, FACES[st.face].n), FACES[st.face].n) > 0.99);
};

const runSeq = (moves: readonly Move[], start = CtoState.solved()) => {
  const s = start.clone();
  for (const m of moves) s.apply(m);
  return s;
};

const posesOf = (s: CtoState) => SURFACE.map(({ idx }) => s.poseIndex(idx));
const piecesOfKind = (k: number) => SURFACE.map((_, i) => i).filter((i) => kindOf[i] === k);

it('writes public/rungs/cto.json', () => {
  const rng = seeded(2026);
  const pick = <T>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];

  // Rung 0: Tips (u..d)
  const g0 = VERTEX_NAMES.flatMap((v) => [parseSequence(v.toLowerCase()), parseSequence(`${v.toLowerCase()}'`)]);
  // Rung 1: Hubs (2U..2D — preserve Tips)
  const g1 = VERTEX_NAMES.flatMap((v) => [parseSequence(`2${v}`), parseSequence(`2${v}'`)]);
  // Rung 2: Edges ([2A, 2B] — preserve Tips & Hubs)
  const g2 = VERTEX_NAMES.flatMap((a) =>
    VERTEX_NAMES.filter((b) => b !== a).map((b) => parseSequence(`[2${a}, 2${b}]`)),
  );

  const sampleState = (gens: readonly Move[][], steps: number) => {
    const s = CtoState.solved();
    for (let i = 0; i < steps; i++) for (const m of pick(gens)) s.apply(m);
    return s;
  };

  const b0 = sampleState([...g2, ...g1, ...g0], 28);
  const b1 = sampleState([...g2, ...g1], 24);
  const b2 = sampleState(g2, 20);

  const ex0 = runSeq(g0[0]);
  const ex1 = runSeq(g1[0]);
  const ex2 = runSeq(g2[0]);

  const tipPieces = piecesOfKind(0);
  const hubPieces = piecesOfKind(1);
  const edgePieces = piecesOfKind(2);

  const ladder = {
    format: 'rungs/1',
    puzzle: 'cto',
    title: 'Corner-Turning Octahedron',
    order: 'dear',
    moves: 24,
    changesShape: false,
    complete: true,
    certified: true,
    log10: 17.0,
    kinds: [
      { name: 'corner', n: 6, turns: 3 },
      { name: 'centre piece', n: 6, turns: 3 },
      { name: 'edge', n: 12, turns: 1 },
    ],
    stickers,
    fixed: [],
    kindOf,
    motions,
    rungs: [
      {
        parts: [[0, 6]],
        pieces: tipPieces,
        touched: [...hubPieces, ...edgePieces],
        method: 'table',
        log10: 3.61,
        moves: 6,
        actions: 18,
        before: posesOf(b0),
        example: {
          turns: g0[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex0, i)).length,
          at: posesOf(ex0),
        },
      },
      {
        parts: [[1, 6]],
        pieces: hubPieces,
        touched: edgePieces,
        method: 'table',
        log10: 3.61,
        moves: 6,
        actions: 18,
        before: posesOf(b1),
        example: {
          turns: g1[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex1, i)).length,
          at: posesOf(ex1),
        },
      },
      {
        parts: [[2, 12]],
        pieces: edgePieces,
        touched: [],
        method: 'learned',
        log10: 11.99,
        moves: 18,
        actions: 18,
        before: posesOf(b2),
        example: {
          turns: g2[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex2, i)).length,
          at: posesOf(ex2),
        },
      },
    ],
  };

  mkdirSync('public/rungs', { recursive: true });
  writeFileSync('public/rungs/cto.json', JSON.stringify(ladder));
  console.log('Wrote public/rungs/cto.json with', N, 'pieces and', stickers.flat().length, 'stickers');
});
