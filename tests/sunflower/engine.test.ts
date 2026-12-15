import { describe, expect, it } from 'vitest';
import { AXIS_COUNT, AXIS_NAMES, NEIGHBOURS } from '../../src/sunflower/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/sunflower/notation';
import { axisAt, hitPiece } from '../../src/sunflower/pick';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/sunflower/pieces';
import {
  JUMBLE_ALGORITHMS,
  KANTEN_ALGORITHMS,
  LEAF_ALGORITHMS,
  MIN_FREE_AXES,
  ORBIT_CROSS_ALGORITHMS,
  invertTurns,
  playSequence,
  scramble,
  seededRng,
} from '../../src/sunflower/scramble';
import { type ScrambleWorkerLike, SunflowerScrambler } from '../../src/sunflower/scrambler';
import { SunflowerModel, SunflowerState, invertTurn } from '../../src/sunflower/state';
import { length, sub } from '../../src/puzzle/vec';

describe('LanLan Sunflower Cube engine', () => {
  const model = new SunflowerModel();

  it('has exact 69 pieces (68 moving + 1 fixed core) and 102 stickers (17 per face)', () => {
    expect(PIECE_COUNT).toBe(69);
    const counts = [0, 0, 0, 0, 0];
    for (const p of PIECES) counts[p.shape]++;
    expect(counts).toEqual([1, 24, 12, 24, 8]);

    const totalStickers = PIECES.reduce((sum, p) => sum + SHAPES[p.shape].faces.length, 0);
    expect(totalStickers).toBe(102);
    const perFace = [0, 0, 0, 0, 0, 0];
    for (const p of PIECES) for (const c of p.colors) perFace[c]++;
    expect(perFace).toEqual([17, 17, 17, 17, 17, 17]);
  });

  it('has 24 symmetric axes, 5 moving pieces per cap, and stops at +-62.80° and +-148.60°', () => {
    const state = SunflowerState.solved(model);
    expect(AXIS_COUNT).toBe(24);
    expect(state.freeAxes().size).toBe(24);
    expect(state.isCubeShape()).toBe(true);
    expect(state.isSolved()).toBe(true);

    for (let a = 0; a < AXIS_COUNT; a++) {
      expect(NEIGHBOURS[a].length).toBe(3);
      const members = state.members(a);
      expect(members.length).toBe(5);
      expect(members.includes(0)).toBe(false); // fixed center-core never moves

      const sPos = state.stops(a, 1);
      const sNeg = state.stops(a, -1);
      expect(sPos.length).toBe(4);
      expect(sNeg.length).toBe(4);
      expect((sPos[0].angle * 180) / Math.PI).toBeCloseTo(62.79943, 3);
      expect((sPos[1].angle * 180) / Math.PI).toBeCloseTo(148.600285, 3);
      expect(sPos[0].isShallow).toBe(true);
      expect(sPos[1].isShallow).toBe(false);
      expect(sPos[0].unblocked).toBe(1);
      expect(sPos[1].unblocked).toBe(2);
      // 180 deg is never a legal stop
      expect(sPos.some((s) => Math.abs(s.angle - Math.PI) < 0.05)).toBe(false);
    }
  });

  it('blocks straddled neighbours and enforces shallow vs deep freedom counts', () => {
    const s1 = SunflowerState.solved(model);
    const tShallow = resolveMove(s1, parseSequence('UFR')[0]);
    expect(tShallow).not.toBeNull();
    expect(s1.apply(tShallow!)).toBe(true);
    expect(s1.isCubeShape()).toBe(false);
    expect(s1.outOfShapeCount()).toBeGreaterThan(0);
    // Out of 3 neighbours of UFR (UFL, URF, FRU), 2 are blocked and 1 is freed.
    const free1 = s1.freeAxes();
    const blockedNeigh1 = NEIGHBOURS[0].filter((j) => !free1.has(j));
    expect(blockedNeigh1.length).toBe(2);
    expect(s1.canTurn(blockedNeigh1[0])).toBe(false);
    expect(resolveMove(s1, { axis: blockedNeigh1[0], stop: { kind: 'index', index: 1 }, dir: -1 })).toBeNull();

    const s2 = SunflowerState.solved(model);
    const tDeep = resolveMove(s2, parseSequence('UFR2')[0]);
    expect(tDeep).not.toBeNull();
    expect(s2.apply(tDeep!)).toBe(true);
    // Edge-mate UFL (axis 1) + 1 corner neighbour are unlocked; only 1 neighbour blocked.
    const free2 = s2.freeAxes();
    const blockedNeigh2 = NEIGHBOURS[0].filter((j) => !free2.has(j));
    expect(blockedNeigh2.length).toBe(1);
    expect(free2.has(1)).toBe(true);
  });

  it('supports notation parsing, formatting, repeats, and exact inversion', () => {
    const seq = parseSequence("(UFR URF2) X 2 [UFL', FRU]'");
    expect(seq.length).toBe(6);
    expect(formatMove(seq[0])).toBe('UFR');
    expect(formatMove(seq[1])).toBe('URF2');
    expect(formatMove(seq[4])).toBe("FRU'");
    expect(formatMove(seq[5])).toBe('UFL');

    const turns = playSequence(model, "UFR UFR'");
    const state = SunflowerState.solved(model);
    for (const t of turns) expect(state.apply(t)).toBe(true);
    expect(state.isSolved()).toBe(true);

    const single = resolveMove(state, parseSequence("UFR2'")[0])!;
    const named = formatMove(nameTurn(state, single, 1));
    expect(named).toBe("UFR2'");
    state.apply(single);
    state.apply(invertTurn(model, single));
    expect(state.isSolved()).toBe(true);
  });

  it('executes verified Kantenstein 3-cycles, Leaf 3-cycles, Orbit-cross, and Jumble algorithms', () => {
    const countMovedByShape = (st: SunflowerState) => {
      const moved = [0, 0, 0, 0, 0];
      for (let i = 0; i < PIECE_COUNT; i++) {
        const d = length(sub(st.center(i), model.placements[i].center));
        if (d > 1e-4) moved[model.placements[i].shape]++;
      }
      return moved;
    };

    for (const alg of KANTEN_ALGORITHMS) {
      const state = SunflowerState.solved(model);
      const turns = playSequence(model, alg);
      for (const t of turns) state.apply(t);
      expect(state.isCubeShape()).toBe(true);
      expect(state.freeAxes().size).toBe(24);
      expect(state.isSolved()).toBe(false);
      expect(countMovedByShape(state)).toEqual([0, 0, 3, 0, 0]);
    }

    for (const alg of LEAF_ALGORITHMS) {
      const state = SunflowerState.solved(model);
      const turns = playSequence(model, alg);
      for (const t of turns) state.apply(t);
      expect(state.isCubeShape()).toBe(true);
      expect(state.freeAxes().size).toBe(24);
      expect(countMovedByShape(state)).toEqual([0, 0, 0, 3, 3]);
    }

    for (const alg of ORBIT_CROSS_ALGORITHMS) {
      const state = SunflowerState.solved(model);
      const turns = playSequence(model, alg);
      for (const t of turns) state.apply(t);
      expect(state.isSolved()).toBe(false);
      const moved = countMovedByShape(state);
      expect(moved[2] + moved[3]).toBeGreaterThan(0); // cross-face edge & leaf orbit exchange
    }

    for (const alg of JUMBLE_ALGORITHMS) {
      const state = SunflowerState.solved(model);
      const turns = playSequence(model, alg);
      for (const t of turns) state.apply(t);
      expect(state.isSolved()).toBe(false);
    }
  });

  it('thoroughly scrambles all piece types while keeping >= MIN_FREE_AXES and exact invertibility', () => {
    const scr = scramble(model, seededRng(20261214));
    expect(scr.turns.length).toBeGreaterThan(200);
    expect(scr.mixed).toBeGreaterThan(150);

    const state = SunflowerState.solved(model);
    for (const t of scr.turns) expect(state.apply(t)).toBe(true);

    expect(state.isSolved()).toBe(false);
    expect(state.isCubeShape()).toBe(false);
    expect(state.freeAxes().size).toBeGreaterThanOrEqual(MIN_FREE_AXES);

    const moved = [0, 0, 0, 0, 0];
    for (let i = 0; i < PIECE_COUNT; i++) {
      if (length(sub(state.center(i), model.placements[i].center)) > 1e-4) {
        moved[model.placements[i].shape]++;
      }
    }
    expect(moved[0]).toBe(0); // center-core fixed
    expect(moved[1]).toBeGreaterThanOrEqual(14); // wings
    expect(moved[2]).toBeGreaterThanOrEqual(11); // edges
    expect(moved[3]).toBeGreaterThanOrEqual(20); // leaves
    expect(moved[4]).toBeGreaterThanOrEqual(7); // corner-hidden

    // Exact inverse returns to solved
    for (const inv of invertTurns(model, scr.turns)) {
      expect(state.apply(inv)).toBe(true);
    }
    expect(state.isSolved()).toBe(true);
  }, 30000);

  it('picks moving pieces cleanly via ray-casting and returns null axis on center-core', () => {
    const state = SunflowerState.solved(model);
    // Hit F (+z) near wing UFR (on +z face around x ~ 0.28, y ~ 0.73)
    const wingHit = hitPiece(state, [0.28, 0.73, 5], [0, 0, -1]);
    expect(wingHit).not.toBeNull();
    expect(model.placements[wingHit!.piece].shape).toBe(1); // wing
    expect(axisAt(state, wingHit!)).toBe(AXIS_NAMES.indexOf('UFR'));

    // Hit F center-core at (0, 0, 1)
    const coreHit = hitPiece(state, [0, 0, 5], [0, 0, -1]);
    expect(coreHit).not.toBeNull();
    expect(coreHit!.piece).toBe(0);
    expect(axisAt(state, coreHit!)).toBeNull();
  });

  it('pre-warms background scrambles via SunflowerScrambler', () => {
    let posted = 0;
    const fakeWorker: ScrambleWorkerLike = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      postMessage(msg) {
        posted++;
        // Reply synchronously with hydrated portable scramble from scramble.ts
        Promise.resolve().then(() => {
          const s = scramble(model, seededRng(msg.seed));
          fakeWorker.onmessage?.({
            data: {
              id: msg.id,
              result: {
                turns: s.turns.map((t) => ({
                  axis: t.axis,
                  angle: t.angle,
                  rot: model.table.get(t.rotId),
                  name: t.name,
                })),
                text: s.text,
                mixed: s.mixed,
              },
            },
          } as MessageEvent);
        });
      },
      terminate() {},
    };

    const scrambler = new SunflowerScrambler(model, () => fakeWorker);
    expect(posted).toBe(1);
    return new Promise<void>((resolve) => {
      scrambler.request((res) => {
        expect(res.turns.length).toBeGreaterThan(100);
        scrambler.dispose();
        resolve();
      });
    });
  }, 30000);
});
