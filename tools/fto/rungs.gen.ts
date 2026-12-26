/**
 * Builds public/rungs/fto.json directly from our FtoState engine so the Solver Rungs viewer
 * (?puzzle=fto&rungs=1) and tests/rungs.test.ts work with real FTO moves and exact piece motions.
 *
 *   npx vitest run -c tools/fto/vitest.config.ts rungs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { FACES, FACE_NAMES, GROUP, type Move } from '../../src/fto/geometry';
import { parseSequence } from '../../src/fto/notation';
import { PIECES } from '../../src/fto/pieces';
import { seeded } from '../../src/fto/scramble';
import { FtoState } from '../../src/fto/state';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const SURFACE = PIECES.map((p, idx) => ({ p, idx })).filter(({ p }) => p.stickers.length > 0);
const N = SURFACE.length; // 42

const motions = GROUP.map((m) => {
  const m4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  const q = new THREE.Quaternion().setFromRotationMatrix(m4);
  if (q.w < 0 || (Math.abs(q.w) < 1e-9 && (q.x < 0 || (q.x === 0 && q.y < 0)))) q.set(-q.x, -q.y, -q.z, -q.w);
  return [q.x, q.y, q.z, q.w, 0, 0, 0].map((v) => Math.round(v * 1e5) / 1e5 + 0);
});

const kindOf = SURFACE.map(({ p }) => {
  if (p.kind === 'centre') return p.orbit === 0 ? 0 : 1;
  if (p.kind === 'edge') return 2;
  return 3;
});

const stickers = SURFACE.map(({ p }) =>
  p.stickers.map((s) => {
    const c = s.polygon.reduce<Vec3>((a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3], [0, 0, 0]);
    const n = FACES[s.face].n;
    return [c[0], c[1], c[2], n[0], n[1], n[2], s.face].map((v, i) => (i < 6 ? Math.round(v * 1e4) / 1e4 + 0 : v));
  }),
);

const sameColor = (s: FtoState, surfaceIdx: number): boolean => {
  const { p, idx } = SURFACE[surfaceIdx];
  const m = s.pose(idx);
  return p.stickers.every((st) => dot(mat3Vec(m, FACES[st.face].n), FACES[st.face].n) > 0.99);
};

const runSeq = (moves: readonly Move[], start = FtoState.solved()) => {
  const s = start.clone();
  for (const m of moves) s.apply(m);
  return s;
};

const posesOf = (s: FtoState) => SURFACE.map(({ idx }) => s.poseIndex(idx));
const piecesOfKind = (k: number) => SURFACE.map((_, i) => i).filter((i) => kindOf[i] === k);

it('writes public/rungs/fto.json', () => {
  const rng = seeded(2026);
  const pick = <T>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];

  // Generators that preserve all earlier rungs while mixing the current + later rungs:
  // Rung 0: Edges (kind 2) — plain face turns
  const g0 = FACE_NAMES.flatMap((f) => [parseSequence(f), parseSequence(`${f}'`)]);
  // Rung 1: Orbit-1 centres (kind 1) — commutators of Orbit-0 faces preserve Edges & Orbit 0
  const o0 = ['U', 'F', 'BR', 'BL'];
  const g1 = o0.flatMap((a) => o0.filter((b) => b !== a).map((b) => parseSequence(`[${a}, ${b}]`)));
  // Rung 2: Orbit-0 centres (kind 0) — sledges on Orbit-1 faces preserve Edges & Orbit 1
  const g2 = [
    "R' L R L'",
    "L' R L R'",
    "D' B D B'",
    "B' D B D'",
    "R' B R B'",
    "L' D L D'",
    "R' D R D'",
    "L' B L B'",
  ].map(parseSequence);
  // Rung 3: Corners (kind 3) — pure corner 3-cycles preserve all 24 centres and 12 edges
  const g3 = [
    "[[R' L R L', F], BL]",
    "[[L' R L R', BL], F]",
    "[[B' D B D', U], BR]",
    "[[D' B D B', BR], U]",
    "[U R' U' R, L' F L F']",
    "[L' F L F', U R' U' R]",
  ].map(parseSequence);

  const sampleState = (gens: readonly Move[][], steps: number) => {
    const s = FtoState.solved();
    for (let i = 0; i < steps; i++) for (const m of pick(gens)) s.apply(m);
    return s;
  };

  // For each rung, build `before` by applying steps from this rung and later rungs so earlier rungs stay solved.
  const b0 = sampleState([...g3, ...g2, ...g1, ...g0], 28);
  const b1 = sampleState([...g3, ...g2, ...g1], 20);
  const b2 = sampleState([...g3, ...g2], 16);
  const b3 = sampleState(g3, 12);

  const ex0 = runSeq(g0[0]);
  const ex1 = runSeq(g1[0]);
  const ex2 = runSeq(g2[0]);
  const ex3 = runSeq(g3[0]);

  const edgePieces = piecesOfKind(2);
  const c1Pieces = piecesOfKind(1);
  const c0Pieces = piecesOfKind(0);
  const cornerPieces = piecesOfKind(3);

  const ladder = {
    format: 'rungs/1',
    puzzle: 'fto',
    title: 'Face-Turning Octahedron',
    order: 'dear',
    moves: 45,
    changesShape: false,
    complete: true,
    certified: true,
    log10: 22.497,
    kinds: [
      { name: 'centre piece', n: 12, turns: 1 },
      { name: 'centre piece', n: 12, turns: 1 },
      { name: 'edge', n: 12, turns: 1 },
      { name: 'corner', n: 6, turns: 2 },
    ],
    stickers,
    fixed: [],
    kindOf,
    motions,
    rungs: [
      {
        parts: [[2, 12]],
        pieces: edgePieces,
        touched: [...c1Pieces, ...c0Pieces, ...cornerPieces],
        method: 'learned',
        log10: 8.38,
        moves: 14,
        actions: 16,
        before: posesOf(b0),
        example: {
          turns: g0[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex0, i)).length,
          at: posesOf(ex0),
        },
      },
      {
        parts: [[1, 12]],
        pieces: c1Pieces,
        touched: [...c0Pieces, ...cornerPieces],
        method: 'learned',
        log10: 5.27,
        moves: 12,
        actions: 24,
        before: posesOf(b1),
        example: {
          turns: g1[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex1, i)).length,
          at: posesOf(ex1),
        },
      },
      {
        parts: [[0, 12]],
        pieces: c0Pieces,
        touched: cornerPieces,
        method: 'learned',
        log10: 5.27,
        moves: 12,
        actions: 24,
        before: posesOf(b2),
        example: {
          turns: g2[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex2, i)).length,
          at: posesOf(ex2),
        },
      },
      {
        parts: [[3, 6]],
        pieces: cornerPieces,
        touched: [],
        method: 'table',
        log10: 4.06,
        moves: 7,
        actions: 12,
        before: posesOf(b3),
        example: {
          turns: g3[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex3, i)).length,
          at: posesOf(ex3),
        },
      },
    ],
  };

  mkdirSync('public/rungs', { recursive: true });
  writeFileSync('public/rungs/fto.json', JSON.stringify(ladder));
  console.log('Wrote public/rungs/fto.json with', N, 'pieces and', stickers.flat().length, 'stickers');
});
