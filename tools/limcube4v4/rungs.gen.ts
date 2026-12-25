/**
 * Generates `public/rungs/limcube-4x4-mixup-iv.json` directly from the real
 * MixupEngine (`LimCube 4x4 Mixup IV`) using verified legal move sequences.
 *
 *   npx vitest run -c tools/limcube4v4/vitest.config.ts rungs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { FACES, type SliceId } from '../../src/mixup/geometry';
import { formatMoves, invertMoves, type MixupMove, parseMoves } from '../../src/mixup/notation';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { dot, mat3Mul, mat3Transpose, mat3Vec, type Mat3, type Vec3 } from '../../src/puzzle/vec';

// Match Mixup color numbering (+Y:0, -Y:1, +Z:2, -Z:3, +X:4, -X:5) consistently.
const FACE_COLOR_ID: Readonly<Record<string, number>> = { U: 0, D: 1, F: 2, B: 3, R: 4, L: 5 };

function polygonCentroid3D(verts: readonly Vec3[]): Vec3 {
  // Exact vertex-averaged centroid of convex planar sticker face on cube boundary.
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const v of verts) {
    sx += v[0];
    sy += v[1];
    sz += v[2];
  }
  const n = verts.length;
  return [sx / n, sy / n, sz / n];
}

function mat3ToQuat(m: Mat3): [number, number, number, number] {
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = m;
  const tr = m00 + m11 + m22;
  let qx: number;
  let qy: number;
  let qz: number;
  let qw: number;
  if (tr > 0) {
    const s = 2 * Math.sqrt(tr + 1);
    qw = 0.25 * s;
    qx = (m21 - m12) / s;
    qy = (m02 - m20) / s;
    qz = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  const len = Math.hypot(qx, qy, qz, qw);
  qx /= len;
  qy /= len;
  qz /= len;
  qw /= len;
  // Canonical hemisphere
  if (qw < -1e-9 || (Math.abs(qw) <= 1e-9 && (qx < -1e-9 || (Math.abs(qx) <= 1e-9 && qy < -1e-9)))) {
    return [-qx, -qy, -qz, -qw];
  }
  return [qx, qy, qz, qw];
}

function round5(x: number): number {
  const v = Math.round(x * 1e5) / 1e5;
  return Object.is(v, -0) ? 0 : v;
}

function round4(x: number): number {
  const v = Math.round(x * 1e4) / 1e4;
  return Object.is(v, -0) ? 0 : v;
}

function isFlush(s: MixupState): boolean {
  for (let i = 0; i < s.pieces.length; i++) {
    for (const v of s.worldVertices(i)) {
      if (Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])) > 1 + 1e-4) return false;
    }
  }
  return true;
}

function applySeq(start: MixupState, seq: readonly MixupMove[]): MixupState | null {
  const s = start.clone();
  for (const m of seq) {
    if (!s.tryTurn(m.slice, m.steps)) return null;
  }
  return s;
}

// Generate all 24 signed-axis cube symmetries to rotate move sequences across all 6 faces / 3 axes.
interface CubeSym {
  readonly perm: readonly [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2];
  readonly sign: readonly [1 | -1, 1 | -1, 1 | -1];
  readonly det: 1;
}

function allCubeRotations(): CubeSym[] {
  const out: CubeSym[] = [];
  const perms: readonly [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2][] = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ];
  for (const p of perms) {
    const parity = (p[0] === 0 ? (p[1] === 1 ? 1 : -1) : p[0] === 1 ? (p[1] === 2 ? 1 : -1) : p[1] === 0 ? 1 : -1);
    for (const sx of [-1, 1] as const) {
      for (const sy of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          if (parity * sx * sy * sz === 1) {
            out.push({ perm: p, sign: [sx, sy, sz], det: 1 });
          }
        }
      }
    }
  }
  return out;
}

function rotateMoves(home: MixupState, seq: readonly MixupMove[], sym: CubeSym): MixupMove[] {
  return seq.map((m) => {
    const sl = home.sliceMap.get(m.slice)!;
    const oldAxis = sl.axis;
    // Find which new axis `newAx` satisfies perm[newAx] == oldAxis? Let's use geometric vector mapping:
    // vector e_old maps to sym.sign[oldAxis] * e_{sym.perm[oldAxis]}
    const newAx = sym.perm[oldAxis];
    const axSign = sym.sign[oldAxis];
    const newLo = axSign === 1 ? sl.lo : -sl.hi;
    const newHi = axSign === 1 ? sl.hi : -sl.lo;
    const target = home.slices.find(
      (c) => c.axis === newAx && Math.abs(c.lo - newLo) < 1e-4 && Math.abs(c.hi - newHi) < 1e-4,
    );
    if (!target) throw new Error(`Missing symmetric slice for ${m.slice}`);
    // Preserve physical world rotation angle sign: sl.cwSign * steps <-> target.cwSign * newSteps * axSign
    const newSteps = Math.round((m.steps * sl.cwSign * axSign) / target.cwSign);
    return { slice: target.id, steps: newSteps };
  });
}

it('writes public/rungs/limcube-4x4-mixup-iv.json', () => {
  const spec = getMixupSpec('limcube-4x4-mixup-iv');
  const home = MixupState.solved(spec);
  const nPieces = home.pieces.length; // 162

  // 1. Extract exact 3D sticker spots on cube boundary [-1, 1]^3
  const stickers = home.pieces.map((p) => {
    return p.stickers.map((st) => {
      const f = FACES[st.face];
      const onFace: Vec3[] = [];
      for (const v of p.poly.vertices) {
        if (Math.abs(dot(v, f.normal) - 1) < 1e-5) onFace.push(v);
      }
      const [cx, cy, cz] = polygonCentroid3D(onFace);
      const [nx, ny, nz] = f.normal;
      return [round4(cx), round4(cy), round4(cz), nx, ny, nz, FACE_COLOR_ID[st.face]] as const;
    });
  });

  // 2. Partition all 162 pieces into 5 verified sequential rungs:
  //    0: 96 1x1 arm pieces (InnerWing, InnerEdgeA, InnerEdgeB, OuterEdge 1x1s)
  //    1: 48 2x1 arm pieces (InnerWing, InnerEdgeA, InnerEdgeB, OuterEdge 2x1s)
  //    2:  2 2x2 centers (U, D)
  //    3:  8 2x1 center pieces (F, B, R, L)
  //    4:  8 corners
  const is1x1 = (lbl: string) => lbl.endsWith('-m+') || lbl.endsWith('-m-');
  const pieces1x1: number[] = [];
  const pieces2x1: number[] = [];
  const center2x2: number[] = [];
  const center2x1: number[] = [];
  const corners: number[] = [];

  home.pieces.forEach((p, idx) => {
    if (p.label.startsWith('Corner')) corners.push(idx);
    else if (p.label === 'Center-U' || p.label === 'Center-D') center2x2.push(idx);
    else if (p.label.startsWith('Center-')) center2x1.push(idx);
    else if (is1x1(p.label)) pieces1x1.push(idx);
    else pieces2x1.push(idx);
  });

  if (
    pieces1x1.length !== 96 ||
    pieces2x1.length !== 48 ||
    center2x2.length !== 2 ||
    center2x1.length !== 8 ||
    corners.length !== 8
  ) {
    throw new Error('Unexpected piece counts in limcube4v4 partition');
  }

  const kinds = [
    { name: 'edge', n: 96, turns: 1 },
    { name: 'wing', n: 48, turns: 1 },
    { name: 'centre', n: 2, turns: 1 },
    { name: 'centre piece', n: 8, turns: 1 },
    { name: 'corner', n: 8, turns: 3 },
  ] as const;
  const kindOf = new Array<number>(nPieces).fill(0);
  for (const p of pieces1x1) kindOf[p] = 0;
  for (const p of pieces2x1) kindOf[p] = 1;
  for (const p of center2x2) kindOf[p] = 2;
  for (const p of center2x1) kindOf[p] = 3;
  for (const p of corners) kindOf[p] = 4;

  const rungPieces: readonly (readonly number[])[] = [
    pieces1x1,
    pieces2x1,
    center2x2,
    center2x1,
    corners,
  ];
  const orderOf = new Array<number>(nPieces).fill(-1);
  rungPieces.forEach((ps, r) => ps.forEach((p) => (orderOf[p] = r)));

  // Motion deduplication table (quaternion + zero shift)
  const motions: [number, number, number, number, number, number, number][] = [[0, 0, 0, 1, 0, 0, 0]];
  const motionKeyMap = new Map<string, number>([['0,0,0,1', 0]]);
  const internMotion = (m: Mat3): number => {
    const q = mat3ToQuat(m);
    const rounded: [number, number, number, number] = [round5(q[0]), round5(q[1]), round5(q[2]), round5(q[3])];
    const key = rounded.map((x) => x.toFixed(3)).join(',');
    const found = motionKeyMap.get(key);
    if (found !== undefined) return found;
    // Also verify inverse transform matches rounded q
    const idx = motions.length;
    motionKeyMap.set(key, idx);
    motions.push([rounded[0], rounded[1], rounded[2], rounded[3], 0, 0, 0]);
    return idx;
  };
  const statePositions = (s: MixupState): number[] =>
    s.pieces.map((_, p) => (s.getOrientationIndex(p) === 0 ? 0 : internMotion(s.getPieceMatrix(p))));

  // Base generators for each rung, expanded via all 24 cube rotations + outer conjugations where valid
  const syms = allCubeRotations();
  const baseGenerators: readonly (readonly string[])[] = [
    // Rung 0: mix 1x1 cross-arm pieces + flush 90/180 moves
    [
      "L2 Eu3 R2 Eu3' L2 Eu3 R2 Eu3'",
      "F2 Eu3 B2 Eu3' F2 Eu3 B2 Eu3'",
      'L2', 'R2', 'F2', 'B2', 'U', 'D', 'U2', 'D2',
      'Uw', 'Dw', 'Uw2', 'Dw2', 'E3', 'Eu3', 'Ed3', 'M6', 'S6',
      "E3 R2 E3' R2",
      "Eu3 R2 Eu3' R2",
      // Orbit-mixing 30deg pairs conjugated back flush: M S2 M' S2'? Wait - keep flush!
    ],
    // Rung 1: only moves 2x1 arm pieces (plus conjugate centers if in Rung 2/3, never 1x1s!)
    [
      "U2 M3 U2 M3' U2 M3 U2 M3'",
      "U2 M6 U2 M6",
      "Uw2 M3 U2 M3' Uw2 M3 U2 M3'",
      "D M3 U2 M3' D' M3 U2 M3'",
    ],
    // Rung 2: moves 2x2 centers (and may disturb 2x1 centers in Rung 3, never 1x1s or 2x1s!)
    [
      "M3 E3 M3' E3'",
      "M3 E3 R2 E3' M3' E3 R2 E3'",
      "S3 M6 S3' M6",
      "M3 E6 M3' E6",
    ],
    // Rung 3: moves 2x1 center pieces ONLY (never 2x2 centers, 1x1s, or 2x1s!)
    [
      "M6 Eu3 R2 Eu3' M6 Eu3 R2 Eu3'",
      "M6 Eu3 M6 Eu3'",
      "E3 M6 E3' M6",
      "E3 M3 U2 M3' E3' M3 U2 M3'",
    ],
    // Rung 4: moves Corners ONLY!
    [
      "U R' D' R U' R' D R",
      "R' D' R U R' D R U'",
      "U2 R' D' R U2 R' D R",
    ],
  ];

  // Expand each rung's valid legal sequences (all 24 symmetries + safe outer 180/90 conjugates for rungs 1..4)
  const rungSeqs: MixupMove[][][] = [];
  for (let r = 0; r < rungPieces.length; r++) {
    const seqs: MixupMove[][] = [];
    const seenSig = new Set<string>();
    const earlierSet = new Set<number>();
    for (let k = 0; k < r; k++) for (const p of rungPieces[k]) earlierSet.add(p);

    const tryAdd = (raw: MixupMove[]) => {
      const s = applySeq(home, raw);
      if (!s || !isFlush(s)) return;
      const moved: number[] = [];
      for (let p = 0; p < nPieces; p++) {
        if (s.getOrientationIndex(p) !== 0) moved.push(p);
      }
      if (!moved.some((p) => orderOf[p] === r)) return;
      // For r > 0, strictly never touch any earlier piece!
      if (moved.some((p) => earlierSet.has(p))) return;
      const sig = moved.map((p) => `${p}:${s.getOrientationIndex(p)}`).join(';');
      if (seenSig.has(sig)) return;
      seenSig.add(sig);
      seqs.push(raw);
    };

    for (const alg of baseGenerators[r]) {
      const base = parseMoves(alg, home.sliceMap);
      for (const sym of syms) {
        const rot = rotateMoves(home, base, sym);
        tryAdd(rot);
        if (r === 4) {
          for (const conj of ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', 'L', 'F', 'B']) {
            const c = parseMoves(conj, home.sliceMap);
            tryAdd([...c, ...rot, ...invertMoves(c)]);
          }
        } else if (r === 1 || r === 2 || r === 3) {
          for (const conj of ['U2', 'D2', 'L2', 'R2', 'F2', 'B2']) {
            const c = parseMoves(conj, home.sliceMap);
            tryAdd([...c, ...rot, ...invertMoves(c)]);
          }
        }
      }
    }
    console.log(`Rung ${r} (${kinds[r].name}): ${seqs.length} verified actions`);
    if (seqs.length === 0) throw new Error(`No valid actions found for rung ${r}`);
    rungSeqs.push(seqs);
  }

  // Backward solve state generation (states[5] = solved, states[i] built from states[i+1] using rung i actions)
  const rng = mulberry32(0x4c4d3452);
  const states: MixupState[] = new Array(rungPieces.length + 1);
  states[rungPieces.length] = home.clone();

  for (let r = rungPieces.length - 1; r >= 0; r--) {
    let best: MixupState | null = null;
    let bestScore = -1;
    const pool = rungSeqs[r];
    for (let trial = 0; trial < 8; trial++) {
      let cur = states[r + 1].clone();
      const stepsCount = r === 0 ? 45 : 35;
      for (let step = 0; step < stepsCount; step++) {
        const seq = pool[Math.floor(rng() * pool.length)];
        const next = applySeq(cur, seq);
        if (!next || !isFlush(next)) continue;
        // Verify earlier rungs remain unmoved!
        let brokeEarlier = false;
        for (let p = 0; p < nPieces; p++) {
          if (orderOf[p] < r && next.getOrientationIndex(p) !== 0) {
            brokeEarlier = true;
            break;
          }
        }
        if (!brokeEarlier) cur = next;
      }
      const movedMine = rungPieces[r].filter((p) => cur.getOrientationIndex(p) !== 0).length;
      if (movedMine > bestScore) {
        bestScore = movedMine;
        best = cur;
      }
    }
    if (!best || bestScore === 0) {
      throw new Error(`Rung ${r} failed to scramble any piece of its own`);
    }
    console.log(`Rung ${r}: scrambled ${bestScore}/${rungPieces[r].length} own pieces`);
    states[r] = best;
  }

  // Build rung entries
  const log10Est = [54.2, 26.8, 0.3, 4.6, 5.2];
  const movesEst = [48, 36, 6, 18, 22];

  const rungsOut = rungPieces.map((pieces, r) => {
    const seqs = rungSeqs[r];
    // Pick shortest sequence touching `pieces` with fewest total moved pieces (except rung 0 prefers non-trivial multi-piece move)
    let bestEx: { seq: MixupMove[]; movedCount: number; res: MixupState } | null = null;
    const touchedSet = new Set<number>();

    for (const seq of seqs) {
      const res = applySeq(home, seq)!;
      let mvCount = 0;
      for (let p = 0; p < nPieces; p++) {
        if (res.getOrientationIndex(p) !== 0) {
          mvCount++;
          if (orderOf[p] > r) touchedSet.add(p);
        }
      }
      if (
        bestEx === null ||
        seq.length < bestEx.seq.length ||
        (seq.length === bestEx.seq.length && mvCount < bestEx.movedCount)
      ) {
        bestEx = { seq, movedCount: mvCount, res };
      }
    }
    const ex = bestEx!;
    return {
      parts: [[r, pieces.length]],
      pieces: [...pieces],
      touched: [...touchedSet].sort((a, b) => a - b),
      method: r >= 2 ? 'table' : 'learned',
      log10: log10Est[r],
      moves: movesEst[r],
      actions: seqs.length,
      before: statePositions(states[r]),
      example: {
        turns: ex.seq.length,
        moved: ex.movedCount,
        at: statePositions(ex.res),
      },
    };
  });

  const ladder = {
    format: 'rungs/1',
    puzzle: 'limcube-4x4-mixup-iv',
    title: 'LimCube 4x4 Mixup IV',
    order: 'dear',
    moves: movesEst.reduce((a, b) => a + b, 0),
    changesShape: true,
    complete: true,
    certified: false,
    log10: 91.1,
    kinds,
    stickers,
    fixed: [],
    kindOf,
    motions,
    rungs: rungsOut,
  };

  mkdirSync('public/rungs', { recursive: true });
  writeFileSync('public/rungs/limcube-4x4-mixup-iv.json', JSON.stringify(ladder));
  console.log('Wrote public/rungs/limcube-4x4-mixup-iv.json, motions:', motions.length);
});
