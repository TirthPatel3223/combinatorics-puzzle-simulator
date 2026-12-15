import { describe, expect, it } from 'vitest';
import {
  CENTER_X_OFFSET,
  CENTER_X_SLOPE,
  CUT_CROSS,
  CUT_D,
  EDGE_LINE,
  EDGE_ORDER,
  FACE_ORDER,
  type FaceId,
} from '../../src/quantum4/config';
import { EDGES } from '../../src/quantum4/geometry';
import { NEIGHBOUR_PAIRS, stillJoined } from '../../src/quantum4/neighbours';
import { formatAlgorithm, invertAlgorithm, parseAlgorithm } from '../../src/quantum4/notation';
import { ALL_STICKER_COUNT, QUANTUM_PIECES, REMOVED_SLIVERS, SURFACE_PIECES } from '../../src/quantum4/pieces';
import { generateQuantumScramble } from '../../src/quantum4/scramble';
import { QuantumState } from '../../src/quantum4/state';

function polygonArea3D(
  verts: readonly (readonly [number, number, number])[],
  n: readonly [number, number, number],
): number {
  let ax = 0;
  let ay = 0;
  let az = 0;
  for (let i = 1; i + 1 < verts.length; i++) {
    const ux = verts[i][0] - verts[0][0];
    const uy = verts[i][1] - verts[0][1];
    const uz = verts[i][2] - verts[0][2];
    const vx = verts[i + 1][0] - verts[0][0];
    const vy = verts[i + 1][1] - verts[0][1];
    const vz = verts[i + 1][2] - verts[0][2];
    ax += uy * vz - uz * vy;
    ay += uz * vx - ux * vz;
    az += ux * vy - uy * vx;
  }
  return 0.5 * (ax * n[0] + ay * n[1] + az * n[2]);
}

describe('MF8 Quantum Cube V4 geometry, bandaging, commutators & scramble engine', () => {
  it('partitions the [-1, 1]^3 cube cleanly into exact surface & internal pieces with 28 stickers/face', () => {
    expect(CUT_D).toBeCloseTo(0.528, 12);
    expect(EDGE_LINE).toBeCloseTo(Math.SQRT2 * CUT_D, 12);
    expect(CUT_CROSS).toBeCloseTo(1 - Math.SQRT2 * CUT_D, 12);
    expect(CENTER_X_SLOPE).toBeCloseTo(Math.SQRT1_2, 12);
    expect(CENTER_X_OFFSET).toBeCloseTo(2 * CUT_D - 1, 12);

    expect(QUANTUM_PIECES.length).toBeGreaterThanOrEqual(200);
    expect(SURFACE_PIECES.length + QUANTUM_PIECES.filter((p) => !p.surface).length).toBe(
      QUANTUM_PIECES.length,
    );
    expect(ALL_STICKER_COUNT).toBe(168);

    const byFace: Record<FaceId, number> = { U: 0, D: 0, F: 0, B: 0, R: 0, L: 0 };
    let areaSum = 0;
    for (const p of QUANTUM_PIECES) {
      for (const st of p.stickers) {
        byFace[st.face]++;
        const area = polygonArea3D(st.verts, st.normal);
        expect(area, `sticker ${st.id} must be CCW wound with positive area`).toBeGreaterThan(1e-5);
        areaSum += area;
      }
    }
    expect(byFace).toEqual({ U: 28, D: 28, F: 28, B: 28, R: 28, L: 28 });
    // 48 cutting slivers are trimmed: one at each corner of the 12 pentagons and 24 small triangles
    // where the face cut, band seam and edge diagonal nearly meet (8 per face).
    expect(REMOVED_SLIVERS.count).toBe(48);
    expect(REMOVED_SLIVERS.volume).toBeLessThan(5e-4);
    // Total cube surface area = 6 * (2 * 2) = 24.0
    expect(areaSum + REMOVED_SLIVERS.area).toBeCloseTo(24, 5);
    // Total cube volume = 2^3 = 8.0
    const volSum = QUANTUM_PIECES.reduce((s, p) => s + p.volume, 0);
    expect(volSum + REMOVED_SLIVERS.volume).toBeCloseTo(8, 5);
  });

  it('frees edge axes after plain quarter turns of the faces, as on the real puzzle', () => {
    const cases: readonly (readonly [string, readonly string[]])[] = [
      ['R', ['UR', 'DR']],
      ['R L', ['UR', 'UL', 'DR', 'DL']],
      ["R L'", ['UR', 'UL', 'DR', 'DL']],
      ['U', ['UF', 'UB']],
      ['U D', ['UF', 'UB', 'DF', 'DB']],
      ['F', ['FR', 'FL']],
      ['F B', ['FR', 'FL', 'BR', 'BL']],
      // A half turn restores a face's orientation, so it frees nothing.
      ['R2 L2', []],
    ];
    for (const [setup, edges] of cases) {
      const st = new QuantumState(QUANTUM_PIECES);
      for (const m of parseAlgorithm(setup)) expect(st.applyMut(m).ok).toBe(true);
      expect(st.unlockedEdges(), setup).toEqual(edges);
      for (const axis of st.unlockedEdges()) {
        const flipped = st.apply({ kind: 'edge', axis, stop: '2' });
        expect(flipped.isCubeShape(), `${setup} ${axis}`).toBe(true);
        expect(flipped.unlockedFaces(), `${setup} ${axis}`).toEqual([...FACE_ORDER]);
        expect(flipped.canTurn(axis), `${setup} ${axis}`).toBe(true);
      }
    }
  });

  it('turns edges by 90°, locking only the two faces that share the edge', () => {
    for (const setup of ['R L', 'U D', 'F B']) {
      const start = new QuantumState(QUANTUM_PIECES);
      for (const m of parseAlgorithm(setup)) expect(start.applyMut(m).ok).toBe(true);
      for (const axis of start.unlockedEdges()) {
        for (const stop of ['q+', 'q-'] as const) {
          const label = `${setup} ${axis} ${stop}`;
          const st = start.apply({ kind: 'edge', axis, stop });
          const free = FACE_ORDER.filter((f) => f !== EDGES[axis].f1 && f !== EDGES[axis].f2);
          expect(st.isCubeShape(), label).toBe(false);
          expect(st.unlockedFaces(), label).toEqual(free);
          expect(st.unlockedEdges(), label).toEqual(start.unlockedEdges());
          for (const f of free) {
            expect(st.apply({ kind: 'face', axis: f, steps: 2 }).orients, `${label} ${f}`).not.toEqual(st.orients);
          }
          const back = st.apply({ kind: 'edge', axis, stop: stop === 'q+' ? 'q-' : 'q+' });
          expect(back.orients, label).toEqual(start.orients);
        }
      }
    }
  });

  it('allows all 6 faces at solved, bandages all 12 edges, and selectively unlocks edge families via 45° setups', () => {
    const st = new QuantumState(QUANTUM_PIECES);
    expect(st.isSolved()).toBe(true);
    expect(st.isCubeShape()).toBe(true);
    expect(st.unlockedFaces()).toEqual([...FACE_ORDER]);
    expect(st.unlockedEdges()).toEqual([]);

    // Every single edge axis must be bandaged in the solved state
    for (const e of EDGE_ORDER) {
      const chk = st.checkTurn(e);
      expect(chk.ok).toBe(false);
      expect(chk.straddlers.length).toBeGreaterThan(0);
    }

    // R L F+ B- chiral setup unlocks all 4 edges in the UR/UL/DR/DL family
    expect(st.applyMut({ kind: 'face', axis: 'R', steps: 2 }).ok).toBe(true);
    expect(st.applyMut({ kind: 'face', axis: 'L', steps: 2 }).ok).toBe(true);
    expect(st.applyMut({ kind: 'face', axis: 'F', steps: 1 }).ok).toBe(true);
    expect(st.applyMut({ kind: 'face', axis: 'B', steps: -1 }).ok).toBe(true);
    expect(st.unlockedEdges()).toEqual(['UR', 'UL', 'DR', 'DL']);

    // Executing a 90° jumble on UR pushes pieces proud of the cube boundary
    expect(st.applyMut({ kind: 'edge', axis: 'UR', stop: 'q+' }).ok).toBe(true);
    expect(st.isCubeShape()).toBe(false);
    expect(st.protruding()).toBeGreaterThan(0);
  });

  it('executes verified Corner <-> Edge <-> Central-X commutator cleanly and returns to cube shape', () => {
    const solved = new QuantumState(QUANTUM_PIECES);
    const st = solved.clone();
    const comm = parseAlgorithm("R L F+ B- UR F UR F3- B+ L' R'");
    for (const m of comm) {
      expect(st.applyMut(m).ok, `blocked on ${formatAlgorithm([m])}`).toBe(true);
    }
    expect(st.isCubeShape()).toBe(true);
    expect(st.isSolved()).toBe(false);
    expect(st.surfaceDisplacementCount(solved)).toBeGreaterThan(0);

    // Inverting restores cleanly
    const inv = invertAlgorithm(comm);
    for (const m of inv) {
      expect(st.applyMut(m).ok).toBe(true);
    }
    expect(st.isSolved()).toBe(true);
  });

  it('isolates and splits all 4 Central-X pieces (2 pentagons + 2 small triangles) via 7-move cube-shaped conjugates', () => {
    const centerPairs = NEIGHBOUR_PAIRS.filter(([a, b]) => {
      const ka = QUANTUM_PIECES[a].kind;
      const kb = QUANTUM_PIECES[b].kind;
      return (ka === 'cent_pent' && kb === 'cent_tri') || (ka === 'cent_tri' && kb === 'cent_pent');
    });
    expect(centerPairs.length).toBe(24);

    // Diagonal 1: splits F and U centers along the first Central-X cut and returns to exact cube shape
    const st1 = new QuantumState(QUANTUM_PIECES);
    const diag1 = parseAlgorithm("U D UFq' R L2 B2 L2 R' UFq");
    for (const m of diag1) expect(st1.applyMut(m).ok).toBe(true);
    expect(st1.isCubeShape()).toBe(true);
    const split1 = centerPairs.filter((p) => !stillJoined(st1, p));
    expect(split1.length).toBe(4);

    // Diagonal 2: splits F and U centers along the second Central-X cut and returns to exact cube shape
    const st2 = new QuantumState(QUANTUM_PIECES);
    const diag2 = parseAlgorithm("U D UFq' R' L2 D2 L2 R UFq");
    for (const m of diag2) expect(st2.applyMut(m).ok).toBe(true);
    expect(st2.isCubeShape()).toBe(true);
    const split2 = centerPairs.filter((p) => !stillJoined(st2, p));
    expect(split2.length).toBe(4);

    // The two diagonals split disjoint sets of center pairs, covering all 8 pairs of F and U
    const unionIds = new Set([...split1, ...split2].map(([a, b]) => `${a}-${b}`));
    expect(unionIds.size).toBe(8);

    // Combining both diagonals isolates a small center triangle from both of its pentagons in cube shape
    const combined = st1.clone();
    for (const m of parseAlgorithm("UFq' R' L2 D2 L2 R UFq")) {
      expect(combined.applyMut(m).ok).toBe(true);
    }
    expect(combined.isCubeShape()).toBe(true);
    const centTris = SURFACE_PIECES.filter((p) => p.kind === 'cent_tri');
    const isolatedTris = centTris.filter((ct) =>
      centerPairs.filter(([a, b]) => a === ct.id || b === ct.id).every((p) => !stillJoined(combined, p)),
    );
    expect(isolatedTris.length).toBeGreaterThanOrEqual(2);
  });

  it('generates only legal scrambles across 20 seeds, moving every piece type between faces', () => {
    const solved = new QuantumState(QUANTUM_PIECES);
    const faceMixedByKind: Record<string, number> = {};

    for (let seed = 1; seed <= 20; seed++) {
      const moves = generateQuantumScramble(seed);
      expect(moves.length).toBeGreaterThanOrEqual(40);

      const st = new QuantumState(QUANTUM_PIECES);
      for (let i = 0; i < moves.length; i++) {
        if (i > 0) {
          expect(moves[i].axis).not.toBe(moves[i - 1].axis);
        }
        const chk = st.applyMut(moves[i]);
        expect(chk.ok, `seed ${seed} step ${i} (${formatAlgorithm([moves[i]])}) blocked`).toBe(
          true,
        );
      }

      expect(st.surfaceDisplacementCount(solved)).toBeGreaterThanOrEqual(95);
      for (const p of SURFACE_PIECES) {
        const m = st.orientation(p.id);
        const c0 = p.centroid;
        const c1 = [
          m[0] * c0[0] + m[1] * c0[1] + m[2] * c0[2],
          m[3] * c0[0] + m[4] * c0[1] + m[5] * c0[2],
          m[6] * c0[0] + m[7] * c0[1] + m[8] * c0[2],
        ];
        const a0 =
          Math.abs(c0[0]) >= Math.abs(c0[1]) && Math.abs(c0[0]) >= Math.abs(c0[2])
            ? 0
            : Math.abs(c0[1]) >= Math.abs(c0[2])
              ? 1
              : 2;
        const a1 =
          Math.abs(c1[0]) >= Math.abs(c1[1]) && Math.abs(c1[0]) >= Math.abs(c1[2])
            ? 0
            : Math.abs(c1[1]) >= Math.abs(c1[2])
              ? 1
              : 2;
        if (a0 !== a1 || Math.sign(c0[a0]) !== Math.sign(c1[a1])) {
          faceMixedByKind[p.kind] = (faceMixedByKind[p.kind] ?? 0) + 1;
        }
      }
    }

    // Every piece orbit (including small_tri, trapezoid, cent_pent, cent_tri, x_inner) must be thoroughly mixed across faces
    expect(faceMixedByKind.corner / 20).toBeGreaterThanOrEqual(5.5);
    expect(faceMixedByKind.mid_bar / 20).toBeGreaterThanOrEqual(7.5);
    expect(faceMixedByKind.thin_bar / 20).toBeGreaterThanOrEqual(17);
    expect(faceMixedByKind.x_inner / 20).toBeGreaterThanOrEqual(8);
    expect(faceMixedByKind.trapezoid / 20).toBeGreaterThanOrEqual(7);
    expect(faceMixedByKind.small_tri / 20).toBeGreaterThanOrEqual(15);
    expect(faceMixedByKind.cent_pent / 20).toBeGreaterThanOrEqual(7.5);
    expect(faceMixedByKind.cent_tri / 20).toBeGreaterThanOrEqual(7.5);
  }, 60_000);

  it('scrambles so that almost no solved neighbours stay together, including splitting all 4 center pieces', () => {
    const kindsOf = (pair: readonly number[]) => pair.map((id) => QUANTUM_PIECES[id].kind).sort().join('+');
    const centerPairs = NEIGHBOUR_PAIRS.filter((p) => kindsOf(p) === 'cent_pent+cent_tri');
    const small = NEIGHBOUR_PAIRS.filter((p) => p.some((id) => QUANTUM_PIECES[id].kind === 'small_tri'));
    const centTris = SURFACE_PIECES.filter((p) => p.kind === 'cent_tri');
    expect(NEIGHBOUR_PAIRS.length).toBe(228);
    expect(centerPairs.length).toBe(24);
    expect(centTris.length).toBe(12);

    let allShare = 0;
    let smallShare = 0;
    let centerShare = 0;
    let isolatedCentTriAvg = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const st = new QuantumState(QUANTUM_PIECES);
      let lifted = new Set<number>();
      let quarterTurns = 0;
      let carried = 0;
      for (const m of generateQuantumScramble(seed)) {
        const chk = st.applyMut(m);
        expect(chk.ok).toBe(true);
        if (m.kind === 'edge' && (m.stop === 'q+' || m.stop === 'q-')) {
          quarterTurns++;
          lifted = new Set(chk.moving);
        } else if (m.kind === 'face' && chk.moving.some((id) => lifted.has(id))) {
          carried++;
        }
      }

      const joined = NEIGHBOUR_PAIRS.filter((p) => stillJoined(st, p)).length / NEIGHBOUR_PAIRS.length;
      expect(joined, `seed ${seed}`).toBeLessThan(0.1);
      allShare += joined / 20;
      smallShare += small.filter((p) => stillJoined(st, p)).length / small.length / 20;
      const centJoined = centerPairs.filter((p) => stillJoined(st, p)).length;
      centerShare += centJoined / centerPairs.length / 20;
      const isolated = centTris.filter((ct) =>
        centerPairs.filter(([a, b]) => a === ct.id || b === ct.id).every((p) => !stillJoined(st, p)),
      ).length;
      isolatedCentTriAvg += isolated / 20;
      expect(centJoined, `seed ${seed} must split center pentagon/triangle pairs`).toBeLessThanOrEqual(8);
      expect(quarterTurns, `seed ${seed}`).toBeGreaterThanOrEqual(2);
      expect(carried, `seed ${seed}`).toBeGreaterThanOrEqual(1);
      expect(st.isCubeShape(), `seed ${seed}`).toBe(false);
      expect(st.unlockedFaces().length, `seed ${seed}`).toBeGreaterThanOrEqual(2);
    }
    expect(allShare).toBeLessThan(0.05);
    expect(smallShare).toBeLessThan(0.07);
    expect(centerShare).toBeLessThan(0.08);
    expect(isolatedCentTriAvg).toBeGreaterThanOrEqual(10);
  }, 60_000);

  it('decouples neighboring rigid super-groups across faces so no large monochrome blocks remain', () => {
    const groupOf = (p: (typeof SURFACE_PIECES)[number]): string => {
      const [x, y, z] = p.centroid;
      if (p.kind === 'corner') return `C:${Math.sign(x)}:${Math.sign(y)}:${Math.sign(z)}`;
      if (p.kind === 'cent_pent' || p.kind === 'cent_tri') {
        return `X:${p.stickers[0]?.face ?? 'none'}`;
      }
      if (p.kind === 'trapezoid' || p.kind === 'small_tri') {
        const f = p.stickers[0]?.face;
        // Split each face's 2 Trap triplets along the face's major separation axis
        const ax = f === 'F' || f === 'B' ? y : f === 'R' || f === 'L' ? z : x;
        return `T:${f}:${Math.sign(ax)}`;
      }
      // mid_bar, thin_bar, x_inner: uniquely identified by which 2 axes exceed CUT_CROSS
      const sx = Math.abs(x) > 0.55 ? Math.sign(x) : 0;
      const sy = Math.abs(y) > 0.55 ? Math.sign(y) : 0;
      const sz = Math.abs(z) > 0.55 ? Math.sign(z) : 0;
      return `E:${sx}:${sy}:${sz}`;
    };

    const stickerRecords: {
      pieceId: number;
      group: string;
      colorFace: FaceId;
      c0: readonly [number, number, number];
      n0: readonly [number, number, number];
    }[] = [];
    for (const p of SURFACE_PIECES) {
      const grp = groupOf(p);
      for (const s of p.stickers) {
        let cx = 0;
        let cy = 0;
        let cz = 0;
        for (const v of s.verts) {
          cx += v[0];
          cy += v[1];
          cz += v[2];
        }
        const k = s.verts.length;
        stickerRecords.push({
          pieceId: p.id,
          group: grp,
          colorFace: s.face,
          c0: [cx / k, cy / k, cz / k],
          n0: s.normal,
        });
      }
    }

    let totalSamePairs = 0;
    let totalCrossPairs = 0;
    let worstMaxPerFace = 0;
    let sumMaxPerFace = 0;
    let totalMoves = 0;
    let qTurnCount = 0;

    for (let seed = 1; seed <= 20; seed++) {
      const moves = generateQuantumScramble(seed);
      totalMoves += moves.length;
      for (const m of moves) {
        if (m.kind === 'edge' && (m.stop === 'q+' || m.stop === 'q-')) qTurnCount++;
      }

      const st = new QuantumState(QUANTUM_PIECES);
      let cubeSnapshot: QuantumState | null = null;
      for (const m of moves) {
        st.applyMut(m);
        if (st.isCubeShape()) cubeSnapshot = st.clone();
      }

      const evalState = cubeSnapshot ?? st;
      const transformed = stickerRecords.map((r) => {
        const m = evalState.orientation(r.pieceId);
        const rot = (v: readonly [number, number, number]): [number, number, number] => [
          m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
          m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
          m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
        ];
        return { ...r, c: rot(r.c0), n: rot(r.n0) };
      });

      const finalTransformed = stickerRecords.map((r) => {
        const m = st.orientation(r.pieceId);
        const rot = (v: readonly [number, number, number]): [number, number, number] => [
          m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
          m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
          m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
        ];
        return { ...r, c: rot(r.c0), n: rot(r.n0) };
      });

      // Measure coplanar cross-group neighbor same-color rate on final state
      for (let i = 0; i < finalTransformed.length; i++) {
        const a = finalTransformed[i];
        for (let j = i + 1; j < finalTransformed.length; j++) {
          const b = finalTransformed[j];
          if (a.group === b.group) continue;
          const ndot = a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2];
          if (ndot < 0.99) continue;
          const dx = a.c[0] - b.c[0];
          const dy = a.c[1] - b.c[1];
          const dz = a.c[2] - b.c[2];
          if (dx * dx + dy * dy + dz * dz < 0.55 * 0.55) {
            totalCrossPairs++;
            if (a.colorFace === b.colorFace) totalSamePairs++;
          }
        }
      }

      // Measure exact cube-face color concentration across all 6 full faces (28 stickers each)
      const byCubeFace: Record<string, { counts: Record<FaceId, number>; total: number }> = {};
      for (const s of transformed) {
        let key: string | null = null;
        if (Math.abs(s.n[0]) > 0.999) key = s.n[0] > 0 ? '+X' : '-X';
        else if (Math.abs(s.n[1]) > 0.999) key = s.n[1] > 0 ? '+Y' : '-Y';
        else if (Math.abs(s.n[2]) > 0.999) key = s.n[2] > 0 ? '+Z' : '-Z';
        if (!key) continue;
        if (!byCubeFace[key]) {
          byCubeFace[key] = { counts: { F: 0, B: 0, R: 0, L: 0, U: 0, D: 0 }, total: 0 };
        }
        byCubeFace[key].counts[s.colorFace]++;
        byCubeFace[key].total++;
      }
      let seedWorstRatio = 0;
      for (const { counts, total } of Object.values(byCubeFace)) {
        const faceMax = Math.max(...Object.values(counts));
        const ratio = faceMax / total;
        if (ratio > seedWorstRatio) seedWorstRatio = ratio;
      }
      sumMaxPerFace += seedWorstRatio;
      if (seedWorstRatio > worstMaxPerFace) worstMaxPerFace = seedWorstRatio;
    }

    const crossGroupSameColorRate = totalSamePairs / Math.max(1, totalCrossPairs);
    const avgMaxShare = sumMaxPerFace / 20;

    expect(crossGroupSameColorRate).toBeLessThan(0.24);
    expect(avgMaxShare).toBeLessThan(0.5);
  }, 60_000);
});
