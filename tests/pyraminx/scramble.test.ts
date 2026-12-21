import { describe, expect, it } from 'vitest';
import { formatMove, invertSequence, parseSequence } from '../../src/pyraminx/notation';
import { MIN_DISTANCE, SCRAMBLE_LAYER_MOVES, scrambleMoves, seeded } from '../../src/pyraminx/scramble';
import { type ScrambleWorkerLike, Scrambler } from '../../src/pyraminx/scrambler';
import { GODS_NUMBER, POSITIONS, tables } from '../../src/pyraminx/solver';
import { PyraminxState } from '../../src/pyraminx/state';
import type { Move } from '../../src/pyraminx/geometry';

describe('the state space', () => {
  it("has 933,120 positions without the tips and God's number 11", () => {
    const { depth, reachable } = tables();
    expect(reachable).toHaveLength(POSITIONS);
    const counts = new Array<number>(GODS_NUMBER + 1).fill(0);
    for (const p of reachable) counts[depth[p]]++;
    // Jaap's Puzzle Page, "Pyraminx": positions by number of layer turns
    expect(counts).toEqual([1, 8, 48, 288, 1728, 9896, 51808, 220111, 480467, 166276, 2457, 32]);
  });
});

describe('scramble', () => {
  const layers = (moves: readonly Move[]) => moves.filter((m) => !m.tip);
  const tips = (moves: readonly Move[]) => moves.filter((m) => m.tip);

  it('is 11 layer turns and at most one turn of each tip, never the same corner twice running', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const moves = scrambleMoves(seeded(seed));
      expect(layers(moves)).toHaveLength(SCRAMBLE_LAYER_MOVES);
      expect(moves.slice(0, SCRAMBLE_LAYER_MOVES)).toEqual(layers(moves));
      expect(new Set(tips(moves).map((m) => m.v)).size).toBe(tips(moves).length);
      layers(moves).forEach((m, i) => i && expect(m.v).not.toBe(layers(moves)[i - 1].v));
    }
  });

  it('leaves a position at least 6 turns from solved', () => {
    const { depth } = tables();
    // walk the layer turns through the solver's own coordinates
    const { next } = tables();
    for (let seed = 1; seed <= 60; seed++) {
      let p = 0;
      for (const m of layers(scrambleMoves(seeded(seed)))) p = next(p, m.v * 2 + (m.k === 1 ? 0 : 1));
      expect(depth[p]).toBeGreaterThanOrEqual(MIN_DISTANCE);
    }
  });

  it('is deterministic for a seed, replays from its text and undoes to solved', () => {
    const moves = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(moves);
    const a = PyraminxState.solved();
    const b = PyraminxState.solved();
    for (const m of moves) a.apply(m);
    for (const m of parseSequence(moves.map(formatMove).join(' '))) b.apply(m);
    for (let i = 0; i < 15; i++) expect(a.poseIndex(i)).toBe(b.poseIndex(i));
    for (const m of invertSequence(moves)) a.apply(m);
    expect(a.isSolved()).toBe(true);
  });

  it('mixes like a random state', () => {
    let wrong = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = PyraminxState.solved();
      for (const m of scrambleMoves(seeded(seed))) s.apply(m);
      wrong += s.wrongStickers();
    }
    // a random position has 2/3 of the 12 tip and 12 axial stickers off, and 3/4 of the 12 edge stickers
    expect(wrong / 200 / 36).toBeGreaterThan(0.66);
    expect(wrong / 200 / 36).toBeLessThan(0.73);
  });
});

describe('scrambler', () => {
  const fake = () => {
    const sent: null[] = [];
    const worker: ScrambleWorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: (m) => sent.push(m),
      terminate: () => {},
    };
    const reply = (moves: Move[]) => worker.onmessage!({ data: moves } as MessageEvent<Move[]>);
    return { worker, sent, reply };
  };
  const one: Move[] = [{ v: 0, tip: false, k: 1 }];
  const two: Move[] = [{ v: 1, tip: false, k: 1 }];

  it('prepares one ahead and answers at once', () => {
    const { worker, sent, reply } = fake();
    const s = new Scrambler(() => worker);
    reply(one);
    const got: Move[][] = [];
    s.request((m) => got.push(m));
    expect(got).toEqual([one]);
    expect(sent).toHaveLength(2);
  });

  it('answers when the worker does, unless cancelled', () => {
    const { worker, reply } = fake();
    const s = new Scrambler(() => worker);
    const got: Move[][] = [];
    s.request((m) => got.push(m));
    s.cancel();
    reply(one);
    expect(got).toEqual([]);
    s.request((m) => got.push(m));
    expect(got).toEqual([one]);
    reply(two);
  });

  it('builds scrambles itself when there is no worker or it fails', () => {
    const got: Move[][] = [];
    new Scrambler(() => null).request((m) => got.push(m));
    const { worker } = fake();
    const s = new Scrambler(() => worker);
    s.request((m) => got.push(m));
    worker.onerror!(new Error('boom'));
    expect(got).toHaveLength(2);
    for (const moves of got) expect(moves.length).toBeGreaterThanOrEqual(SCRAMBLE_LAYER_MOVES);
  });
});
