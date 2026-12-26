/**
 * Builds public/rungs/master-cto.json directly from our MasterCtoState engine.
 *
 *   npx vitest run -c tools/master-cto/vitest.config.ts rungs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { FACES, GROUP, type Move, VERTEX_NAMES } from '../../src/mastercto/geometry';
import { parseSequence } from '../../src/mastercto/notation';
import { PIECES } from '../../src/mastercto/pieces';
import { seeded } from '../../src/mastercto/scramble';
import { MasterCtoState } from '../../src/mastercto/state';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const SURFACE = PIECES.map((p, idx) => ({ p, idx })).filter(({ p }) => p.stickers.length > 0);
const N = SURFACE.length; // 56

const motions = GROUP.map((m) => {
  const m4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  const q = new THREE.Quaternion().setFromRotationMatrix(m4);
  if (q.w < 0 || (Math.abs(q.w) < 1e-9 && (q.x < 0 || (q.x === 0 && q.y < 0)))) q.set(-q.x, -q.y, -q.z, -q.w);
  return [q.x, q.y, q.z, q.w, 0, 0, 0].map((v) => Math.round(v * 1e5) / 1e5 + 0);
});

// Kinds: 0: centre (8), 1: hub (6), 2: midEdge (12), 3: wingEdge (24), 4: tip (6)
const kindOf = SURFACE.map(({ p }) => {
  if (p.kind === 'centre') return 0;
  if (p.kind === 'hub') return 1;
  if (p.kind === 'midEdge') return 2;
  if (p.kind === 'wingEdge') return 3;
  return 4;
});

const stickers = SURFACE.map(({ p }) =>
  p.stickers.map((s) => {
    const c = s.polygon.reduce<Vec3>((a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3], [0, 0, 0]);
    const n = FACES[s.face].n;
    return [c[0], c[1], c[2], n[0], n[1], n[2], s.face].map((v, i) => (i < 6 ? Math.round(v * 1e4) / 1e4 + 0 : v));
  }),
);

const sameColor = (s: MasterCtoState, surfaceIdx: number): boolean => {
  const { p, idx } = SURFACE[surfaceIdx];
  const m = s.pose(idx);
  return p.stickers.every((st) => dot(mat3Vec(m, FACES[st.face].n), FACES[st.face].n) > 0.99);
};

const runSeq = (moves: readonly Move[], start = MasterCtoState.solved()) => {
  const s = start.clone();
  for (const m of moves) s.apply(m);
  return s;
};

const posesOf = (s: MasterCtoState) => SURFACE.map(({ idx }) => s.poseIndex(idx));
const piecesOfKind = (k: number) => SURFACE.map((_, i) => i).filter((i) => kindOf[i] === k);

it('writes public/rungs/master-cto.json', () => {
  const rng = seeded(2026);
  const pick = <T>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];

  // Rung 0: Face centres (3U..3D)
  const g0 = VERTEX_NAMES.flatMap((v) => [parseSequence(`3${v}`), parseSequence(`3${v}'`)]);
  // Rung 1: Middle edges (4U, 4R, 4F — preserve all face centres)
  const g1 = ['4U', '4R', '4F', "4U'", "4R'", "4F'"].map(parseSequence);
  // Rung 2: Hubs (2U..2D — preserve face centres & middle edges)
  const g2 = VERTEX_NAMES.flatMap((v) => [parseSequence(`2${v}`), parseSequence(`2${v}'`)]);
  // Rung 3: Wing edges ([2A, 3B] — preserve centres, middle edges & hubs)
  const g3 = VERTEX_NAMES.flatMap((a) =>
    ['3U', '3R', '3F'].map((b) => parseSequence(`[2${a}, ${b}]`)),
  );
  // Rung 4: Tips (u..d — preserve everything else)
  const g4 = VERTEX_NAMES.flatMap((v) => [parseSequence(v.toLowerCase()), parseSequence(`${v.toLowerCase()}'`)]);

  const sampleState = (gens: readonly Move[][], steps: number) => {
    const s = MasterCtoState.solved();
    for (let i = 0; i < steps; i++) for (const m of pick(gens)) s.apply(m);
    return s;
  };

  const b0 = sampleState([...g4, ...g3, ...g2, ...g1, ...g0], 40);
  const b1 = sampleState([...g4, ...g3, ...g2, ...g1], 32);
  const b2 = sampleState([...g4, ...g3, ...g2], 24);
  const b3 = sampleState([...g4, ...g3], 20);
  const b4 = sampleState(g4, 12);

  const ex0 = runSeq(g0[0]);
  const ex1 = runSeq(g1[0]);
  const ex2 = runSeq(g2[0]);
  const ex3 = runSeq(g3[0]);
  const ex4 = runSeq(g4[0]);

  const centrePieces = piecesOfKind(0);
  const hubPieces = piecesOfKind(1);
  const midEdgePieces = piecesOfKind(2);
  const wingEdgePieces = piecesOfKind(3);
  const tipPieces = piecesOfKind(4);

  const ladder = {
    format: 'rungs/1',
    puzzle: 'master-cto',
    title: 'Master CTO',
    order: 'dear',
    moves: 62,
    changesShape: false,
    complete: true,
    certified: true,
    log10: 44.0,
    kinds: [
      { name: 'centre piece', n: 8, turns: 1 },
      { name: 'edge', n: 12, turns: 1 },
      { name: 'centre piece', n: 6, turns: 3 },
      { name: 'wing', n: 24, turns: 1 },
      { name: 'corner', n: 6, turns: 3 },
    ],
    stickers,
    fixed: [],
    kindOf: SURFACE.map(({ p }) => {
      if (p.kind === 'centre') return 0;
      if (p.kind === 'midEdge') return 1;
      if (p.kind === 'hub') return 2;
      if (p.kind === 'wingEdge') return 3;
      return 4;
    }),
    motions,
    rungs: [
      {
        parts: [[0, 8]],
        pieces: centrePieces,
        touched: [...midEdgePieces, ...hubPieces, ...wingEdgePieces, ...tipPieces],
        method: 'learned',
        log10: 4.6,
        moves: 10,
        actions: 18,
        before: posesOf(b0),
        example: {
          turns: g0[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex0, i)).length,
          at: posesOf(ex0),
        },
      },
      {
        parts: [[1, 12]],
        pieces: midEdgePieces,
        touched: [...hubPieces, ...wingEdgePieces, ...tipPieces],
        method: 'learned',
        log10: 11.99,
        moves: 18,
        actions: 9,
        before: posesOf(b1),
        example: {
          turns: g1[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex1, i)).length,
          at: posesOf(ex1),
        },
      },
      {
        parts: [[2, 6]],
        pieces: hubPieces,
        touched: [...wingEdgePieces, ...tipPieces],
        method: 'table',
        log10: 3.61,
        moves: 6,
        actions: 18,
        before: posesOf(b2),
        example: {
          turns: g2[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex2, i)).length,
          at: posesOf(ex2),
        },
      },
      {
        parts: [[3, 24]],
        pieces: wingEdgePieces,
        touched: tipPieces,
        method: 'learned',
        log10: 23.79,
        moves: 24,
        actions: 18,
        before: posesOf(b3),
        example: {
          turns: g3[0].length,
          moved: SURFACE.filter((_, i) => !sameColor(ex3, i)).length,
          at: posesOf(ex3),
        },
      },
      {
        parts: [[4, 6]],
        pieces: tipPieces,
        touched: [],
        method: 'table',
        log10: 3.61,
        moves: 6,
        actions: 18,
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
  writeFileSync('public/rungs/master-cto.json', JSON.stringify(ladder));
  console.log('Wrote public/rungs/master-cto.json with', N, 'pieces and', stickers.flat().length, 'stickers');
});
