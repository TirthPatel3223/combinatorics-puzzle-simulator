import { describe, expect, it } from 'vitest';
import { ChunkMeter, chunkSizes, intactness, jumbleWalk, largestChunk } from '../src/puzzle/jumble';
import { mulberry32 } from '../src/puzzle/moves';
import { type Mat3, axisAngleMat3, mat3Mul } from '../src/puzzle/vec';
import { CUBE_ROTATIONS } from '../src/curvy/pieces';
import { buildModel as buildSkewby } from '../src/skewbycopter/pieces';
import { generateScramble as skewby } from '../src/skewbycopter/scramble';
import { SkewbyState } from '../src/skewbycopter/state';
import { buildModel as buildTwins } from '../src/twinsskewb/pieces';
import { generateScramble as twins } from '../src/twinsskewb/scramble';
import { TwinsState } from '../src/twinsskewb/state';
import { generateQuantumScramble } from '../src/quantum4/scramble';
import { getPieceSet } from '../src/quantum4/pieces';
import { QuantumState } from '../src/quantum4/state';

const I: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

describe('chunks', () => {
  it('counts pieces turned by a cube rotation as still in the same chunk', () => {
    const meter = new ChunkMeter(CUBE_ROTATIONS);
    for (const r of CUBE_ROTATIONS) expect(meter.label(r)).toBe(meter.label(I));
  });

  it('keeps pieces together that were turned together, and parts the others', () => {
    const meter = new ChunkMeter(CUBE_ROTATIONS);
    const q = axisAngleMat3([1 / Math.sqrt(2), 1 / Math.sqrt(2), 0], 0.7);
    const labels = [...CUBE_ROTATIONS.map((r) => mat3Mul(q, r))].map((m) => meter.label(m));
    expect(new Set(labels).size).toBe(1);
    expect(labels[0]).not.toBe(meter.label(I));
  });

  it('measures how broken up a puzzle is', () => {
    expect(chunkSizes([1, 1, 2, 1])).toEqual([3, 1]);
    expect(largestChunk([1, 1, 2, 1])).toBe(0.75);
    expect(intactness([1, 1, 1])).toBe(1);
    expect(intactness([1, 2, 3, 4])).toBe(0.25);
  });
});

describe('jumbleWalk', () => {
  // A toy puzzle: axis i relabels piece i.
  const rules = {
    clone: (s: number[]) => [...s],
    apply: (s: number[], m: { i: number; to: number }) => void (s[m.i] = m.to),
    free: (s: number[]) => s.map((_, i) => i),
    moves: (_: number[], i: number) => [0, 1, 2, 3].map((to) => ({ i, to })),
    labels: (s: number[]) => s,
  };

  it('breaks the puzzle up, leaves the start alone and returns the moves it played', () => {
    const start = [0, 0, 0, 0, 0, 0, 0, 0];
    const r = jumbleWalk(start, rules, mulberry32(1), { moves: 40, minFree: 1 });
    expect(start).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.score).toBeLessThan(0.35);
    const replay = [...start];
    r.moves.forEach((m) => rules.apply(replay, m));
    expect(replay).toEqual(r.state);
    r.moves.forEach((m, k) => k && expect(m.i).not.toBe(r.moves[k - 1].i));
    expect(r.moves.length).toBeGreaterThanOrEqual(12);
  });

  it('stops at the first state it is told to accept, once it is long enough', () => {
    const options = { moves: 40, minFree: 1, minMoves: 5, patience: 40 };
    const r = jumbleWalk([0, 0, 0, 0, 0, 0, 0, 0], rules, mulberry32(2), { ...options, accept: (s) => s[3] !== 0 });
    expect(r.moves.length).toBeGreaterThanOrEqual(5);
    expect(r.state[3]).not.toBe(0);
    expect(r.moves.slice(5).every((m, k, all) => m.i !== 3 || k === all.length - 1 || m.to === 0)).toBe(true);
    const any = jumbleWalk([0, 0, 0, 0], rules, mulberry32(3), { ...options, accept: () => true });
    expect(any.moves).toHaveLength(5);
  });

  it('weighs a penalty against how broken up the puzzle is', () => {
    const options = { moves: 40, minFree: 1, patience: 40, heat: 0 };
    const r = jumbleWalk([0, 0, 0, 0, 0, 0], rules, mulberry32(4), { ...options, penalty: (s) => s.filter((x) => x !== 2).length });
    expect(r.state).toEqual([2, 2, 2, 2, 2, 2]);
    expect(r.score).toBe(1);
  });

  it('plays nothing when asked for no moves or when every move would lock the puzzle', () => {
    expect(jumbleWalk([0, 0], rules, mulberry32(1), { moves: 0, minFree: 1 }).moves).toEqual([]);
    expect(jumbleWalk([0, 0], rules, mulberry32(1), { moves: 9, minFree: 3 }).moves).toEqual([]);
  });
});

describe('scrambles end thoroughly jumbled', () => {
  const meter = new ChunkMeter(CUBE_ROTATIONS);

  it('Skewby Copter Plus and Twins Skewb', () => {
    const check = (name: string, orient: ArrayLike<number>, matrix: (id: number) => Mat3) =>
      expect(largestChunk(Array.from(orient, (id) => meter.label(matrix(id)))), name).toBeLessThan(0.4);
    const sm = buildSkewby();
    const tm = buildTwins();
    for (let seed = 1; seed <= 3; seed++) {
      const a = SkewbyState.solved(sm);
      for (const t of skewby(sm, mulberry32(seed)).turns) a.apply(t);
      check(`skewby ${seed}`, a.orient, (id) => sm.table.get(id));
      const b = TwinsState.solved(tm);
      for (const t of twins(tm, mulberry32(seed)).turns) b.apply(t);
      check(`twins ${seed}`, b.orient, (id) => tm.table.get(id));
    }
  }, 120_000);

  it('Quantum Cube', () => {
    for (const v of ['v2', 'v4'] as const) {
      for (let seed = 1; seed <= 4; seed++) {
        const st = new QuantumState(getPieceSet(v).pieces);
        for (const m of generateQuantumScramble(seed, v)) expect(st.applyMut(m).ok).toBe(true);
        const labels = getPieceSet(v).surface.map((p) => meter.label(st.orientation(p.id)));
        expect(largestChunk(labels), `${v} seed ${seed}`).toBeLessThan(0.55);
      }
    }
  }, 60_000);
});
