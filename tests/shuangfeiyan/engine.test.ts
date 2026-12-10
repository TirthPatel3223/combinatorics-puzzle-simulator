import { describe, expect, it } from 'vitest';
import { AXIS_COUNT, AXIS_NAMES, NEIGHBOURS, axisKind } from '../../src/shuangfeiyan/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/shuangfeiyan/notation';
import { hitPiece, axisAt } from '../../src/shuangfeiyan/pick';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/shuangfeiyan/pieces';
import {
  CUBE_ALGORITHMS,
  JUMBLE_ALGORITHMS,
  MIN_FREE_AXES,
  MIX_ALGORITHMS,
  invertTurns,
  playSequence,
  scramble,
  seededRng,
} from '../../src/shuangfeiyan/scramble';
import { type ScrambleWorkerLike, ShuangFeiYanScrambler } from '../../src/shuangfeiyan/scrambler';
import { ShuangFeiYanModel, ShuangFeiYanState, invertTurn } from '../../src/shuangfeiyan/state';
import { ShuangFeiYanAnimator } from '../../src/shuangfeiyan/render/animator';
import * as THREE from 'three';

describe('DaYan ShuangFeiYan engine', () => {
  const model = new ShuangFeiYanModel();

  it('has exact 86 moving pieces and 126 stickers (21 per face)', () => {
    expect(PIECE_COUNT).toBe(86);
    const totalStickers = PIECES.reduce((sum, p) => sum + SHAPES[p.shape].faces.length, 0);
    expect(totalStickers).toBe(126);
    const perFace = [0, 0, 0, 0, 0, 0];
    for (const p of PIECES) for (const c of p.colors) perFace[c]++;
    expect(perFace).toEqual([21, 21, 21, 21, 21, 21]);
  });

  it('has 16 axes with symmetric solved stops (H = 5 stops at 60 deg steps, P = 4 stops)', () => {
    const state = ShuangFeiYanState.solved(model);
    expect(AXIS_COUNT).toBe(16);
    expect(state.freeAxes().size).toBe(16);
    expect(state.isCubeShape()).toBe(true);
    expect(state.isSolved()).toBe(true);

    for (let a = 0; a < AXIS_COUNT; a++) {
      const sPos = state.stops(a, 1);
      const sNeg = state.stops(a, -1);
      if (axisKind(a) === 'H') {
        expect(sPos.length).toBe(5);
        expect(sNeg.length).toBe(5);
        expect(sPos[0].angle).toBeCloseTo(Math.PI / 3, 6);
        expect(sPos[0].unblocked).toBe(NEIGHBOURS[a].length);
      } else {
        expect(sPos.length).toBe(4);
        expect(sNeg.length).toBe(4);
        // Stop 1 (~67.11 deg) unlocks 1 neighbour; stop 2 (~146.44 deg) unlocks 3 neighbours.
        expect(sPos[0].unblocked).toBe(1);
        expect(sPos[1].unblocked).toBe(3);
        expect(sPos[2].unblocked).toBe(3);
        expect(sPos[3].unblocked).toBe(1);
      }
    }
  });

  it('Ufr (60 deg H turn) leaves all 12 P axes unlocked for cross-corner turns', () => {
    const state = ShuangFeiYanState.solved(model);
    const ufr = resolveMove(state, parseSequence('Ufr')[0]);
    expect(ufr).not.toBeNull();
    expect(state.apply(ufr!)).toBe(true);
    expect(state.isCubeShape()).toBe(true);
    expect(state.freeAxes().size).toBe(16);
    expect(state.isSolved()).toBe(false);

    // Every P axis can immediately turn through the rotated Ufr cap.
    const uf = resolveMove(state, parseSequence('Uf')[0]);
    expect(uf).not.toBeNull();
    expect(state.apply(uf!)).toBe(true);
    expect(state.isCubeShape()).toBe(false);
    expect(state.outOfShapeCount()).toBeGreaterThan(0);
  });

  it('P stop 2 (~146.44 deg) unlocks 3 neighbours including H, while stop 1 (~67.11 deg) unlocks 1 P neighbour', () => {
    const s1 = ShuangFeiYanState.solved(model);
    const uf1 = resolveMove(s1, parseSequence('Uf')[0])!;
    s1.apply(uf1);
    const free1 = s1.freeAxes();
    const blockedNeigh1 = NEIGHBOURS[4].filter((j) => !free1.has(j));
    expect(blockedNeigh1.length).toBe(4);

    const s2 = ShuangFeiYanState.solved(model);
    const uf2 = resolveMove(s2, parseSequence('Uf2')[0])!;
    s2.apply(uf2);
    const free2 = s2.freeAxes();
    const blockedNeigh2 = NEIGHBOURS[4].filter((j) => !free2.has(j));
    expect(blockedNeigh2.length).toBe(2);
    expect(free2.has(0)).toBe(true); // Ufr H axis unlocked!
  });

  it('supports notation round-trips, repeats, and exact inversion back to solved', () => {
    const seq = parseSequence("(Ufr Uf2 Ufr' Uf2') Rf'");
    expect(seq.length).toBe(5);
    expect(formatMove(seq[0])).toBe('Ufr');
    expect(formatMove(seq[1])).toBe('Uf2');

    const state = ShuangFeiYanState.solved(model);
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

  it('handles 60-step seeded jumbling random walk and returns to exact solved on inverse', () => {
    const state = ShuangFeiYanState.solved(model);
    const played = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let step = 0; step < 60; step++) {
      const free = [...state.freeAxes()];
      expect(free.length).toBeGreaterThan(0);
      const ax = free[Math.floor(rand() * free.length)];
      const dir = rand() < 0.5 ? 1 : -1;
      const stops = state.stops(ax, dir);
      expect(stops.length).toBeGreaterThan(0);
      const pick = stops[Math.floor(rand() * Math.min(2, stops.length))].turn;
      expect(state.apply(pick)).toBe(true);
      played.push(pick);
    }
    expect(state.isSolved()).toBe(false);
    for (let i = played.length - 1; i >= 0; i--) {
      expect(state.apply(invertTurn(model, played[i]))).toBe(true);
    }
    expect(state.isSolved()).toBe(true);
  });

  it('ray picker hits front face and resolves moving axis', () => {
    const state = ShuangFeiYanState.solved(model);
    const hit = hitPiece(state, [-0.3, 0.3, 4], [0, 0, -1]);
    expect(hit).not.toBeNull();
    const ax = axisAt(state, hit!);
    expect(ax).toBe(AXIS_NAMES.indexOf('Fu'));
    // Hit Ufr corner
    const hitH = hitPiece(state, [2, 2, 2], [-1, -1, -1]);
    expect(hitH).not.toBeNull();
    expect(axisAt(state, hitH!)).toBe(0);
  });

  it('plays all CUBE_ALGORITHMS and JUMBLE_ALGORITHMS cleanly and produces algorithm-based scrambles', () => {
    for (const alg of CUBE_ALGORITHMS) {
      const turns = playSequence(model, alg);
      expect(turns.length).toBeGreaterThanOrEqual(4);
      const st = ShuangFeiYanState.solved(model);
      for (const t of turns) st.apply(t);
      expect(st.isCubeShape()).toBe(true);
      expect(st.isSolved()).toBe(false);
    }
    for (const alg of JUMBLE_ALGORITHMS) {
      const turns = playSequence(model, alg);
      const st = ShuangFeiYanState.solved(model);
      for (const t of turns) st.apply(t);
      expect(st.freeAxes().size).toBeGreaterThanOrEqual(14);
      expect(st.isSolved()).toBe(false);
    }
    expect(MIX_ALGORITHMS.length).toBe(CUBE_ALGORITHMS.length + JUMBLE_ALGORITHMS.length);

    const scram = scramble(model, seededRng(42), 6, 3, 6);
    expect(scram.turns.length).toBeGreaterThan(20);
    expect(scram.mixed).toBeGreaterThan(6);
    const st = ShuangFeiYanState.solved(model);
    for (const t of scram.turns) expect(st.apply(t)).toBe(true);
    expect(st.freeAxes().size).toBeGreaterThanOrEqual(MIN_FREE_AXES);
    expect(st.isSolved()).toBe(false);
    for (const t of invertTurns(model, scram.turns)) expect(st.apply(t)).toBe(true);
    expect(st.isSolved()).toBe(true);
  }, 60_000); // plays every algorithm plus a full scramble; exceeds vitest's 5 s default on slower CI runners

  it('ShuangFeiYanScrambler serves prefetched worker scrambles immediately and falls back synchronously', () => {
    // Fallback without worker:
    const syncScrambler = new ShuangFeiYanScrambler(model, () => null);
    let syncRes = null as ReturnType<typeof scramble> | null;
    syncScrambler.request((r) => {
      syncRes = r;
    });
    expect(syncRes).not.toBeNull();
    expect(syncRes!.turns.length).toBeGreaterThan(20);

    // Mock background worker prefetch:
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
    const prefetched = new ShuangFeiYanScrambler(model, () => {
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
    const anim = new ShuangFeiYanAnimator(visuals, ShuangFeiYanState.solved(model));
    const ufr = resolveMove(anim.visualState, parseSequence('Ufr')[0])!;
    let applied = 0;
    anim.onApplied = () => {
      applied++;
    };
    anim.enqueue(ufr, 200);
    expect(anim.busy).toBe(true);
    anim.update(0);
    anim.update(100);
    expect(anim.busy).toBe(true);
    anim.update(250);
    expect(applied).toBe(1);
    expect(anim.busy).toBe(false);
    expect(anim.visualState.isSolved()).toBe(false);

    // Undo and verify back to solved after animation finishes
    anim.enqueue(invertTurn(model, ufr), 100);
    anim.update(300);
    anim.update(450);
    expect(applied).toBe(2);
    expect(anim.visualState.isSolved()).toBe(true);
  });
});
