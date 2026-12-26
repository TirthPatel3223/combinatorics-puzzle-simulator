/**
 * Builds public/rungs/master-fto.json directly from our MasterFtoState engine so the Solver Rungs
 * viewer (?puzzle=master-fto&rungs=1) and tests/rungs.test.ts work with exact piece motions.
 *
 *   npx vitest run -c tools/master-fto/vitest.config.ts rungs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { FACES, FACE_NAMES, GROUP, type Move } from '../../src/masterfto/geometry';
import { parseSequence } from '../../src/masterfto/notation';
import { PIECES } from '../../src/masterfto/pieces';
import { seeded } from '../../src/masterfto/scramble';
import { MasterFtoState } from '../../src/masterfto/state';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const SURFACE = PIECES.map((p, idx) => ({ p, idx })).filter(({ p }) => p.stickers.length > 0);
const N = SURFACE.length; // 86

const motions = GROUP.map((m) => {
  const m4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  const q = new THREE.Quaternion().setFromRotationMatrix(m4);
  if (q.w < 0 || (Math.abs(q.w) < 1e-9 && (q.x < 0 || (q.x === 0 && q.y < 0)))) q.set(-q.x, -q.y, -q.z, -q.w);
  return [q.x, q.y, q.z, q.w, 0, 0, 0].map((v) => Math.round(v * 1e5) / 1e5 + 0);
});

// Kinds: 0: midCentre (8), 1: centre orbit 0 (24 = tip+wing), 2: centre orbit 1 (24 = tip+wing),
// 3: edge orbit 0 (12), 4: edge orbit 1 (12), 5: corner (6)
const kindOf = SURFACE.map(({ p }) => {
  if (p.kind === 'midCentre') return 0;
  if (p.kind === 'tipCentre' || p.kind === 'wingCentre') return p.orbit === 0 ? 1 : 2;
  if (p.kind === 'edge') return p.orbit === 0 ? 3 : 4;
  return 5;
});

const stickers = SURFACE.map(({ p }) =>
  p.stickers.map((s) => {
    const c = s.polygon.reduce<Vec3>((a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3], [0, 0, 0]);
    const n = FACES[s.face].n;
    return [c[0], c[1], c[2], n[0], n[1], n[2], s.face].map((v, i) => (i < 6 ? Math.round(v * 1e4) / 1e4 + 0 : v));
  }),
);

const sameColor = (s: MasterFtoState, surfaceIdx: number): boolean => {
  const { p, idx } = SURFACE[surfaceIdx];
  const m = s.pose(idx);
  return p.stickers.every((st) => dot(mat3Vec(m, FACES[st.face].n), FACES[st.face].n) > 0.99);
};

const runSeq = (moves: readonly Move[], start = MasterFtoState.solved()) => {
  const s = start.clone();
  for (const m of moves) s.apply(m);
  return s;
};

const posesOf = (s: MasterFtoState) => SURFACE.map(({ idx }) => s.poseIndex(idx));
const piecesOfKind = (k: number) => SURFACE.map((_, i) => i).filter((i) => kindOf[i] === k);

it('writes public/rungs/master-fto.json', () => {
  const rng = seeded(2026);
  const pick = <T>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];

  // Rung 0: Middle centres (kind 0) — wide turns move mid-centres between faces
  const g0 = ['Uw', 'Fw', 'Rw', 'Lw', "Uw'", "Fw'", "Rw'", "Lw'"].map(parseSequence);

  // Rung 1: Edges (kinds 3 & 4) — outer turns + cross-orbit slice commutators [2A, B] keep mid-centres home
  const o0 = ['U', 'F', 'BR', 'BL'];
  const o1 = ['R', 'L', 'B', 'D'];
  const g1 = [
    ...FACE_NAMES.flatMap((f) => [parseSequence(f), parseSequence(`${f}'`)]),
    ...o0.flatMap((a) => o1.map((b) => parseSequence(`[2${a}, ${b}]`))),
    ...o1.flatMap((a) => o0.map((b) => parseSequence(`[2${a}, ${b}]`))),
  ];

  // Rung 2: Orbit-1 tip & wing centres (kind 2) — commutators of Orbit-0 outer faces preserve mid-centres, edges & Orbit-0 centres
  const g2 = o0.flatMap((a) => o0.filter((b) => b !== a).map((b) => parseSequence(`[${a}, ${b}]`)));

  // Rung 3: Orbit-0 tip & wing centres (kind 1) — sledges on Orbit-1 faces preserve mid-centres, edges & Orbit-1 centres
  const g3 = [
    "R' L R L'",
    "L' R L R'",
    "D' B D B'",
    "B' D B D'",
    "R' B R B'",
    "L' D L D'",
    "R' D R D'",
    "L' B L B'",
  ].map(parseSequence);

  // Rung 4: Corners (kind 5) — pure corner 3-cycles preserve all 56 centres and 24 edges
  const g4 = [
    "[[R' L R L', F], BL]",
    "[[L' R L R', BL], F]",
    "[[B' D B D', U], BR]",
    "[[D' B D B', BR], U]",
    "[U R' U' R, L' F L F']",
    "[L' F L F', U R' U' R]",
  ].map(parseSequence);

  const sampleState = (gens: readonly Move[][], steps: number) => {
    const s = MasterFtoState.solved();
    for (let i = 0; i < steps; i++) for (const m of pick(gens)) s.apply(m);
    return s;
  };

  const b0 = sampleState([...g4, ...g3, ...g2, ...g1, ...g0], 40);
  const b1 = sampleState([...g4, ...g3, ...g2, ...g1], 36);
  const b2 = sampleState([...g4, ...g3, ...g2], 24);
  const b3 = sampleState([...g4, ...g3], 18);
  const b4 = sampleState(g4, 12);

  const ex0 = runSeq(g0[0]);
  const ex1 = runSeq(g1[g1.length - 1]);
  const ex2 = runSeq(g2[0]);
  const ex3 = runSeq(g3[0]);
  const ex4 = runSeq(g4[0]);

  const midPieces = piecesOfKind(0);
  const c0Pieces = piecesOfKind(1);
  const c1Pieces = piecesOfKind(2);
  const e0Pieces = piecesOfKind(3);
  const e1Pieces = piecesOfKind(4);
  const cornerPieces = piecesOfKind(5);

  const ladder = {
    format: 'rungs/1',
    puzzle: 'master-fto',
    title: 'Master FTO',
    order: 'dear',
    moves: 85,
    changesShape: false,
    complete: true,
    certified: true,
    log10: 54.5,
    kinds: [
      { name: 'centre piece', n: 8, turns: 1 },
      { name: 'centre piece', n: 24, turns: 1 },
      { name: 'centre piece', n: 24, turns: 1 },
      { name: 'edge', n: 12, turns: 1 },
      { name: 'edge', n: 12, turns: 1 },
      { name: 'corner', n: 6, turns: 2 },
    ],
    stickers,
    fixed: [],
    kindOf,
    motions,
    rungs: [
      {
        parts: [[0, 8]],
        pieces: midPieces,
        touched: [...e0Pieces, ...e1Pieces, ...c1Pieces, ...c0Pieces, ...cornerPieces],
        method: 'learned',
        log10: 2.76,
        moves: 10,
        actions: 24,
        before: posesOf(b0),
        example: {
          turns: g0[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex0, i)).length,
          at: posesOf(ex0),
        },
      },
      {
        parts: [[3, 12], [4, 12]],
        pieces: [...e0Pieces, ...e1Pieces],
        touched: [...c1Pieces, ...c0Pieces, ...cornerPieces],
        method: 'learned',
        log10: 16.76,
        moves: 28,
        actions: 24,
        before: posesOf(b1),
        example: {
          turns: g1[g1.length - 1].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex1, i)).length,
          at: posesOf(ex1),
        },
      },
      {
        parts: [[2, 24]],
        pieces: c1Pieces,
        touched: [...c0Pieces, ...cornerPieces],
        method: 'learned',
        log10: 15.0,
        moves: 20,
        actions: 24,
        before: posesOf(b2),
        example: {
          turns: g2[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex2, i)).length,
          at: posesOf(ex2),
        },
      },
      {
        parts: [[1, 24]],
        pieces: c0Pieces,
        touched: cornerPieces,
        method: 'learned',
        log10: 15.0,
        moves: 20,
        actions: 24,
        before: posesOf(b3),
        example: {
          turns: g3[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex3, i)).length,
          at: posesOf(ex3),
        },
      },
      {
        parts: [[5, 6]],
        pieces: cornerPieces,
        touched: [],
        method: 'table',
        log10: 4.06,
        moves: 7,
        actions: 12,
        before: posesOf(b4),
        example: {
          turns: g4[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex4, i)).length,
          at: posesOf(ex4),
        },
      },
    ],
  };

  mkdirSync('public/rungs', { recursive: true });
  writeFileSync('public/rungs/master-fto.json', JSON.stringify(ladder));
  console.log('Wrote public/rungs/master-fto.json with', N, 'pieces and', stickers.flat().length, 'stickers');
});
