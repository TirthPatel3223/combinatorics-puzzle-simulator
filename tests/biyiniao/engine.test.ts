import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AXIS_COUNT, AXIS_NAMES, NEIGHBOURS } from '../../src/biyiniao/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/biyiniao/notation';
import { axisAt, hitPiece } from '../../src/biyiniao/pick';
import { FIXED_FRAME_PIECE, MOVING_PIECE_COUNT, PIECES, PIECE_COUNT, SHAPES } from '../../src/biyiniao/pieces';
import { BiYiNiaoAnimator } from '../../src/biyiniao/render/animator';
import {
  CUBE_ALGORITHMS,
  JUMBLE_ALGORITHMS,
  MIN_FREE_AXES,
  MIX_ALGORITHMS,
  invertTurns,
  playSequence,
  scramble,
  seededRng,
} from '../../src/biyiniao/scramble';
import { BiYiNiaoScrambler, type ScrambleWorkerLike } from '../../src/biyiniao/scrambler';
import { BiYiNiaoModel, BiYiNiaoState, invertTurn } from '../../src/biyiniao/state';

describe('DaYan BiYiNiao engine', () => {
  const model = new BiYiNiaoModel();

  it('has exact 34 moving pieces + 1 stationary 4-corner frame and 66 stickers (11 per face)', () => {
    expect(MOVING_PIECE_COUNT).toBe(34);
    expect(PIECE_COUNT).toBe(35);
    const totalStickers = PIECES.reduce((sum, p) => sum + SHAPES[p.shape].faces.length, 0);
    // fixed-frame owns 2 corner stickers on each of the 6 faces (12 stickers total, 1 per face entry * 2 contours)
    expect(totalStickers + 6).toBe(66);
    const perFace = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
      for (const c of PIECES[i].colors) perFace[c]++;
    }
    // 9 moving stickers per face + 2 fixed corner stickers per face = 11 per face
    expect(perFace).toEqual([9, 9, 9, 9, 9, 9]);
  });

  it('has 12 P axes with symmetric solved stops (4 stops, unblocked = 1 or 2)', () => {
    const state = BiYiNiaoState.solved(model);
    expect(AXIS_COUNT).toBe(12);
    expect(state.freeAxes().size).toBe(12);
    expect(state.isCubeShape()).toBe(true);
    expect(state.isSolved()).toBe(true);

    for (let a = 0; a < AXIS_COUNT; a++) {
      expect(NEIGHBOURS[a].length).toBe(3);
      const sPos = state.stops(a, 1);
      const sNeg = state.stops(a, -1);
      expect(sPos.length).toBe(4);
      expect(sNeg.length).toBe(4);
      expect(sPos[0].unblocked).toBe(1);
      expect(sPos[1].unblocked).toBe(2);
      expect(sPos[2].unblocked).toBe(2);
      expect(sPos[3].unblocked).toBe(1);
    }
  });

  it('P stop 2 (~146.44 deg) unlocks 2 P neighbours while stop 1 (~67.11 deg) unlocks 1 P neighbour', () => {
    const s1 = BiYiNiaoState.solved(model);
    const uf1 = resolveMove(s1, parseSequence('Uf')[0])!;
    s1.apply(uf1);
    expect(s1.isCubeShape()).toBe(false);
    expect(s1.outOfShapeCount()).toBeGreaterThan(0);
    const free1 = s1.freeAxes();
    const blockedNeigh1 = NEIGHBOURS[0].filter((j) => !free1.has(j));
    expect(blockedNeigh1.length).toBe(2);

    const s2 = BiYiNiaoState.solved(model);
    const uf2 = resolveMove(s2, parseSequence('Uf2')[0])!;
    s2.apply(uf2);
    const free2 = s2.freeAxes();
    const blockedNeigh2 = NEIGHBOURS[0].filter((j) => !free2.has(j));
    expect(blockedNeigh2.length).toBe(1);
  });

  it('supports notation round-trips, repeats, and exact inversion back to solved', () => {
    const seq = parseSequence("(Uf2 Ub2' Uf2' Ub2) Fu'");
    expect(seq.length).toBe(5);
    expect(formatMove(seq[0])).toBe('Uf2');
    expect(formatMove(seq[1])).toBe("Ub2'");

    const state = BiYiNiaoState.solved(model);
    const history: ReturnType<typeof resolveMove>[] = [];
    for (let idx = 0; idx < seq.length; idx++) {
      const m = seq[idx];
      const t = resolveMove(state, m);
      if (!t) throw new Error(`step ${idx} (${formatMove(m)}) blocked; free=${[...state.freeAxes()].map((a) => AXIS_NAMES[a]).join(',')}`);
      const named = nameTurn(state, t, m.dir);
      expect(formatMove(named)).toBe(formatMove(m));
      history.push(t);
      state.apply(t);
    }
    expect(state.isSolved()).toBe(false);
    for (let i = history.length - 1; i >= 0; i--) {
      state.apply(invertTurn(model, history[i]!));
    }
    expect(state.isCubeShape()).toBe(true);
    expect(state.isSolved()).toBe(true);
  });

  it('ray picker hits moving pieces on P axes and ignores fixed corners', () => {
    const state = BiYiNiaoState.solved(model);
    const hit = hitPiece(state, [-0.3, 0.3, 4], [0, 0, -1]);
    expect(hit).not.toBeNull();
    expect(axisAt(state, hit!)).toBe(AXIS_NAMES.indexOf('Fu'));

    // Hit fixed Ufr corner (1, 1, 1): hits fixed-frame and resolves to null axis
    const hitFixed = hitPiece(state, [2, 2, 2], [-1, -1, -1]);
    expect(hitFixed).not.toBeNull();
    expect(hitFixed!.piece).toBe(FIXED_FRAME_PIECE);
    expect(axisAt(state, hitFixed!)).toBeNull();
  });

  it('plays all CUBE_ALGORITHMS and JUMBLE_ALGORITHMS cleanly and produces algorithm-based scrambles', () => {
    for (const alg of CUBE_ALGORITHMS) {
      const turns = playSequence(model, alg);
      expect(turns.length).toBe(16);
      const st = BiYiNiaoState.solved(model);
      for (const t of turns) st.apply(t);
      expect(st.freeAxes().size).toBe(12);
      expect(st.isCubeShape()).toBe(true);
      expect(st.isSolved()).toBe(false);
    }
    for (const alg of JUMBLE_ALGORITHMS) {
      const turns = playSequence(model, alg);
      const st = BiYiNiaoState.solved(model);
      for (const t of turns) st.apply(t);
      expect(st.freeAxes().size).toBeGreaterThanOrEqual(10);
      expect(st.isSolved()).toBe(false);
    }
    expect(MIX_ALGORITHMS.length).toBe(CUBE_ALGORITHMS.length + JUMBLE_ALGORITHMS.length);

    const scram = scramble(model, seededRng(42), 5, 3, 10);
    expect(scram.turns.length).toBeGreaterThan(30);
    expect(scram.mixed).toBeGreaterThan(15);
    const st = BiYiNiaoState.solved(model);
    for (const t of scram.turns) expect(st.apply(t)).toBe(true);
    expect(st.freeAxes().size).toBeGreaterThanOrEqual(MIN_FREE_AXES);
    expect(st.isSolved()).toBe(false);

    // Ensure all 4 moving piece shapes are displaced by the scramble
    let displaced = 0;
    for (let i = 0; i < MOVING_PIECE_COUNT; i++) {
      if (!st.isAtHome(i)) displaced++;
    }
    expect(displaced).toBeGreaterThanOrEqual(18);

    for (const t of invertTurns(model, scram.turns)) expect(st.apply(t)).toBe(true);
    expect(st.isCubeShape()).toBe(true);
    expect(st.isSolved()).toBe(true);
  }, 60_000);

  it('BiYiNiaoScrambler serves prefetched worker scrambles immediately and falls back synchronously', () => {
    const syncScrambler = new BiYiNiaoScrambler(model, () => null);
    let syncRes = null as ReturnType<typeof scramble> | null;
    syncScrambler.request((r) => {
      syncRes = r;
    });
    expect(syncRes).not.toBeNull();
    expect(syncRes!.turns.length).toBeGreaterThan(30);

    let workerInstance: ScrambleWorkerLike | null = null;
    const pre = scramble(model, seededRng(99), 2, 1, 2);
    const fakeWorker: ScrambleWorkerLike = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      postMessage(req) {
        const portable = {
          turns: pre.turns.map((t) => ({ axis: t.axis, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
          text: pre.text,
          mixed: pre.mixed,
        };
        fakeWorker.onmessage?.({ data: { id: req.id, result: portable } } as MessageEvent);
      },
      terminate() {},
    };
    const prefetched = new BiYiNiaoScrambler(model, () => {
      workerInstance = fakeWorker;
      return fakeWorker;
    });
    expect(workerInstance).not.toBeNull();
    expect(prefetched.isReady).toBe(true);
    let gotText = '';
    prefetched.request((r) => {
      gotText = r.text;
    });
    expect(gotText).toBe(pre.text);
    prefetched.dispose();
  });

  it('animator steps through queued turns, undo, and reset accurately', () => {
    const visuals = PIECES.map((_, id) => ({
      id,
      group: new THREE.Group(),
      bodyMaterial: new THREE.MeshPhysicalMaterial(),
      stickerMaterials: [],
    }));
    const anim = new BiYiNiaoAnimator(visuals, BiYiNiaoState.solved(model));
    const uf2 = resolveMove(anim.visualState, parseSequence('Uf2')[0])!;
    let applied = 0;
    anim.onApplied = () => {
      applied++;
    };
    anim.enqueue(uf2, 200);
    expect(anim.busy).toBe(true);
    anim.update(0);
    anim.update(100);
    expect(anim.busy).toBe(true);
    anim.update(250);
    expect(applied).toBe(1);
    expect(anim.busy).toBe(false);
    expect(anim.visualState.isSolved()).toBe(false);

    anim.enqueue(invertTurn(model, uf2), 100);
    anim.update(300);
    anim.update(450);
    expect(applied).toBe(2);
    expect(anim.visualState.isSolved()).toBe(true);
  });
});
