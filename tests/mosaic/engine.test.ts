import { describe, expect, it } from 'vitest';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { TIMING } from '../../src/mosaic/config';
import { CORNERS, type Depth, type Move, invertMove, moveRotation } from '../../src/mosaic/geometry';
import { EXAMPLES, formatMove, invertSequence, parseSequence } from '../../src/mosaic/notation';
import { partAt } from '../../src/mosaic/pick';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT, pieceAt } from '../../src/mosaic/pieces';
import { scrambleMoves } from '../../src/mosaic/scramble';
import { MosaicState } from '../../src/mosaic/state';

/** A repeatable random number generator. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL_MOVES: Move[] = CORNERS.flatMap((_, corner) =>
  (['tip', 'deep'] as const).flatMap((depth) => ([1, -1] as const).map((dir) => ({ corner, depth, dir }))),
);

const run = (moves: readonly Move[], state = MosaicState.solved()) => {
  for (const m of moves) state.apply(m);
  return state;
};

/** Pieces of each kind that are not exactly where and how they started. */
function changed(state: MosaicState): Record<string, number> {
  const solved = MosaicState.solved();
  const out: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    if (state.pose(i).some((v, k) => Math.abs(v - solved.pose(i)[k]) > 1e-9)) out[p.kind] = (out[p.kind] ?? 0) + 1;
  });
  return out;
}

describe('mosaic pieces', () => {
  it('are 8 tips, 24 petals, 12 diamonds, 8 shells and a core, with 16 stickers a face', () => {
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    expect(PIECE_COUNT).toBe(53);
    expect(STICKER_COUNT).toBe(96);
    for (const face of ['U', 'D', 'F', 'B', 'R', 'L']) {
      expect(PIECES.flatMap((p) => p.colors).filter((c) => c === face)).toHaveLength(16);
    }
  });

  it('fill the cube exactly once', () => {
    const rng = seeded(1);
    const hits = new Array<number>(PIECE_COUNT).fill(0);
    for (let i = 0; i < 40000; i++) {
      const p: Vec3 = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      const piece = pieceAt(p);
      expect(piece).toBeGreaterThanOrEqual(0);
      hits[piece]++;
    }
    hits.forEach((n) => expect(n).toBeGreaterThan(0));
  });

  it('are never cut by a turn: points of one piece stay together', () => {
    // The pieces are what the spheres make; a turn must carry whole pieces and keep every cut in place.
    const rng = seeded(2);
    for (let i = 0; i < 4000; i++) {
      const p: Vec3 = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      const from = pieceAt(p);
      const state = MosaicState.solved();
      for (const move of ALL_MOVES) {
        const carried = state.members(move).includes(from);
        const q = carried ? mat3Vec(moveRotation(move), p) : p;
        const to = pieceAt(q);
        expect(to).toBeGreaterThanOrEqual(0);
        expect(PIECES[to].kind).toBe(PIECES[from].kind);
      }
    }
  });
});

describe('mosaic turns', () => {
  it('carry 4 pieces (tip) or 11 (deep)', () => {
    const state = MosaicState.solved();
    CORNERS.forEach((_, corner) => {
      expect(state.members({ corner, depth: 'tip' })).toHaveLength(4);
      expect(state.members({ corner, depth: 'deep' })).toHaveLength(11);
    });
  });

  it('have order 3 and are undone by their inverse', () => {
    for (const move of ALL_MOVES) {
      expect(changed(run([move, move, move]))).toEqual({});
      expect(changed(run([move, invertMove(move)]))).toEqual({});
      expect(run([move]).isSolved()).toBe(false);
    }
  });

  it('always keep every piece in a place of its own', () => {
    const state = run(scrambleMoves(seeded(3), 300));
    const places = new Set(
      PIECES.map((p, i) => `${p.kind}:${state.point(i).map((v) => Math.round(v * 1000) + 0).join()}`),
    );
    expect(places.size).toBe(PIECE_COUNT);
  });

  it('keep tip turns and deep turns of different corners where they belong', () => {
    // Neighbouring tips never share a piece, so their turns commute.
    expect(changed(run(parseSequence('[ufr, ufl]')))).toEqual({});
  });
});

describe('mosaic algorithms', () => {
  const alg = (name: string) => changed(run(parseSequence(EXAMPLES.find((e) => e.name === name)!.text)));

  it('petal 3-cycle moves three petals and nothing else', () => {
    expect(alg('Petal 3-cycle')).toEqual({ petal: 3 });
  });

  it('diamond 3-cycle moves three diamonds and nothing else', () => {
    expect(alg('Diamond 3-cycle')).toEqual({ edge: 3 });
  });

  it('deep commutator moves whole edge triples', () => {
    const moved = alg('Redi-style commutator');
    expect(moved.edge).toBe(3);
    expect(moved.petal).toBe(6);
  });

  it('deep turns alone keep each edge triple together, like a Redi Cube', () => {
    const rng = seeded(4);
    const state = MosaicState.solved();
    for (let i = 0; i < 200; i++) state.apply({ corner: Math.floor(rng() * 8), depth: 'deep', dir: rng() < 0.5 ? 1 : -1 });
    PIECES.forEach((p, i) => {
      if (p.kind !== 'edge') return;
      // the two petals on this edge have been turned exactly as the diamond has
      const mates = PIECES.map((q, j) => ({ q, j })).filter(
        ({ q }) => q.kind === 'petal' && q.colors.every((c) => p.colors.includes(c)),
      );
      expect(mates).toHaveLength(2);
      for (const { j } of mates) {
        const diamond = state.point(i);
        const petal = state.point(j);
        expect(Math.hypot(diamond[0] - petal[0], diamond[1] - petal[1], diamond[2] - petal[2])).toBeLessThan(0.3);
      }
    });
  });
});

describe('mosaic notation, scramble and picking', () => {
  it('round-trips every move', () => {
    for (const move of ALL_MOVES) expect(parseSequence(formatMove(move))).toEqual([move]);
    expect(parseSequence('ufr2')).toEqual(parseSequence("ufr'"));
    expect(parseSequence('(UFR ubl)2')).toHaveLength(4);
    expect(() => parseSequence('Ufr')).toThrow();
    expect(() => parseSequence('UD F')).toThrow();
  });

  it('scrambles with the listed turns, which undo back to solved', () => {
    const moves = scrambleMoves(seeded(5));
    expect(moves).toHaveLength(TIMING.scrambleTurns);
    moves.forEach((m, i) => i && expect(m.corner).not.toBe(moves[i - 1].corner));
    expect(new Set(moves.map((m) => m.depth))).toEqual(new Set<Depth>(['tip', 'deep']));
    const state = run(moves);
    expect(state.isSolved()).toBe(false);
    expect(state.wrongStickers()).toBeGreaterThan(40);
    expect(run(parseSequence(moves.map(formatMove).join(' '))).wrongStickers()).toBe(state.wrongStickers());
    expect(changed(run(invertSequence(moves), state))).toEqual({});
  });

  it('turns the tip when a tip is clicked and the whole corner otherwise', () => {
    const state = MosaicState.solved();
    const piece = (kind: string) => PIECES.findIndex((p) => p.kind === kind && p.rep.every((v) => v > -0.3));
    expect(partAt(state, piece('corner'), [0.9, 0.9, 1])).toEqual({ corner: 0, depth: 'tip' });
    expect(partAt(state, piece('petal'), [0.4, 0.9, 1])).toMatchObject({ depth: 'deep' });
    expect(partAt(state, piece('edge'), [0.2, 0.7, 1])).toEqual({ corner: 0, depth: 'deep' });
    expect(partAt(state, PIECE_COUNT - 1, [0, 0, 0])).toBeNull();
  });
});
