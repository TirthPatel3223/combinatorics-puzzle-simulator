import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, type Vec3, add, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';
import { CUT_RADIUS, FACE_IDS } from '../../src/bubbloid4x4x5/config';
import { CORNERS, HALF, type Move, inCorner, moveRotation } from '../../src/bubbloid4x4x5/geometry';
import { EXAMPLES, formatMove, invertSequence, parseSequence } from '../../src/bubbloid4x4x5/notation';
import { CORE_PIECE, PIECES, PIECE_COUNT, PIECE_KINDS, SHAPES, STICKER_COUNT, pieceAt, pieceBalls } from '../../src/bubbloid4x4x5/pieces';
import { scrambleMoves } from '../../src/bubbloid4x4x5/scramble';
import { BubbloidState } from '../../src/bubbloid4x4x5/state';

const MOVES: Move[] = CORNERS.flatMap((_, corner) => [
  { corner, dir: 1 as const },
  { corner, dir: -1 as const },
]);

/**
 * What a point can ever experience: follow it through every turn sequence and note which balls hold
 * it each time. Two points with the same record can never be separated, so they are one piece.
 */
function closureSignature(x: Vec3): string {
  const key = (m: Mat3, t: Vec3) => `${m.join()}|${t.map((v) => Math.round(v * 2)).join()}`;
  const queue: { m: Mat3; t: Vec3 }[] = [{ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }];
  const seen = new Set([key(queue[0].m, queue[0].t)]);
  const record: string[] = [];
  for (let i = 0; i < queue.length; i++) {
    const { m, t } = queue[i];
    const y = add(mat3Vec(m, x), t);
    const mask = CORNERS.map((_, c) => (inCorner(y, c) ? 1 : 0)).join('');
    record.push(`${key(m, t)}:${mask}`);
    for (const move of MOVES) {
      if (!inCorner(y, move.corner)) continue;
      const p = moveRotation(move);
      const o = CORNERS[move.corner].origin;
      const next = { m: mat3Mul(p, m), t: add(mat3Vec(p, sub(t, o)), o) };
      const k = key(next.m, next.t);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(next);
      }
    }
  }
  return record.sort().join(';');
}

const distanceTo = (p: Vec3, c: Vec3) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);

/** Random points of the box, away from every cut sphere. */
function samples(count: number, seed: number): Vec3[] {
  const rng = mulberry32(seed);
  const cuts = PIECES.flatMap(pieceBalls);
  const out: Vec3[] = [];
  while (out.length < count) {
    const p: Vec3 = [0, 1, 2].map((k) => (2 * rng() - 1) * HALF[k]) as unknown as Vec3;
    if (cuts.every((b) => Math.abs(distanceTo(p, b.centre) - CUT_RADIUS) > 0.01)) out.push(p);
  }
  return out;
}

describe('bubbloid pieces', () => {
  it('has 8 corners, 28 wings, 16 inner pieces and a core', () => {
    const count = (kind: string) => PIECES.filter((p) => p.kind === kind).length;
    expect(PIECE_KINDS.map(count)).toEqual([8, 28, 16, 1]);
    expect(PIECE_COUNT).toBe(53);
    expect(STICKER_COUNT).toBe(116);
  });

  it('puts 16 stickers on each 4×4 face and 21 (4×5 and the core) on the others', () => {
    const perFace = Object.fromEntries(FACE_IDS.map((f) => [f, 0]));
    for (const p of PIECES) for (const f of p.colors) perFace[f]++;
    expect(perFace).toEqual({ U: 16, D: 16, F: 21, B: 21, R: 21, L: 21 });
  });

  it('gives every sticker face a face of the box its piece touches', () => {
    for (let i = 0; i < CORE_PIECE; i++) {
      expect(PIECES[i].colors.length).toBe(SHAPES[PIECES[i].kind].faces.length);
      expect(new Set(PIECES[i].colors).size).toBe(PIECES[i].colors.length);
    }
  });

  it('partitions the box: every point is in exactly one piece', () => {
    const balls = PIECES.map(pieceBalls);
    for (const x of samples(4000, 1)) {
      const holders = balls.filter((list) => list.every((b) => distanceTo(x, b.centre) < CUT_RADIUS === b.inside));
      expect(holders.length).toBe(1);
    }
  });

  it('is exactly the partition that the turns make: same piece iff inseparable', () => {
    const signatureOf = new Map<number, string>();
    const pieceOf = new Map<string, number>();
    for (const x of [...samples(3000, 2), ...PIECES.map((p) => p.rep)]) {
      const piece = pieceAt(x);
      const sig = closureSignature(x);
      expect(signatureOf.get(piece) ?? sig).toBe(sig);
      expect(pieceOf.get(sig) ?? piece).toBe(piece);
      signatureOf.set(piece, sig);
      pieceOf.set(sig, piece);
    }
    expect(signatureOf.size).toBe(53);
  });
});

describe('bubbloid turns', () => {
  it('carries one corner, three inner pieces and six wings, in three-cycles', () => {
    for (let c = 0; c < 8; c++) {
      const members = BubbloidState.solved().members(c);
      const kinds = members.map((i) => PIECES[i].kind).sort();
      expect(kinds.filter((k) => k === 'corner').length).toBe(1);
      expect(kinds.filter((k) => k === 'inner').length).toBe(3);
      expect(kinds.filter((k) => k === 'wing').length).toBe(6);
      expect(members.length).toBe(10);
    }
  });

  it('has order 3 and keeps every point in a slot', () => {
    for (const move of MOVES) {
      const s = BubbloidState.solved();
      for (let k = 0; k < 3; k++) {
        s.apply(move);
        for (let i = 0; i < PIECE_COUNT; i++) {
          const slot = pieceAt(s.point(i));
          expect(slot).toBeGreaterThanOrEqual(0);
          expect(PIECES[slot].kind).toBe(PIECES[i].kind);
        }
        expect(s.isSolved()).toBe(k === 2);
      }
    }
  });

  it('undoes a long sequence', () => {
    const s = BubbloidState.solved();
    const moves = scrambleMoves(mulberry32(7), 60);
    moves.forEach((m) => s.apply(m));
    expect(s.isSolved()).toBe(false);
    invertSequence(moves).forEach((m) => s.apply(m));
    expect(s.isSolved()).toBe(true);
  });

  it('never moves the core', () => {
    const s = BubbloidState.solved();
    scrambleMoves(mulberry32(3), 200).forEach((m) => s.apply(m));
    expect(s.point(CORE_PIECE)).toEqual(PIECES[CORE_PIECE].rep);
    for (let c = 0; c < 8; c++) expect(s.members(c)).not.toContain(CORE_PIECE);
  });
});

describe('bubbloid scramble', () => {
  /** The slots a piece can be turned into. */
  function orbit(piece: number): number[] {
    const found = new Set([piece]);
    const queue = [BubbloidState.solved()];
    for (let k = 0; k < queue.length; k++) {
      for (const move of MOVES) {
        const next = queue[k].clone();
        next.apply(move);
        const slot = pieceAt(next.point(piece));
        if (!found.has(slot)) {
          found.add(slot);
          queue.push(next);
        }
      }
    }
    return [...found];
  }

  it('splits the edge pieces into two orbits of 8 and two of 14', () => {
    const seen = new Set<number>();
    const sizes: number[] = [];
    for (let i = 0; i < CORE_PIECE; i++) {
      if (PIECES[i].kind === 'corner' || seen.has(i)) continue;
      const slots = orbit(i);
      slots.forEach((s) => seen.add(s));
      sizes.push(slots.length);
    }
    expect(sizes.sort((a, b) => a - b)).toEqual([8, 8, 14, 14]);
  });

  it('is 200 turns, never twice running on one corner, and mixes the puzzle', () => {
    const moves = scrambleMoves(mulberry32(2));
    expect(moves.length).toBe(200);
    moves.forEach((m, i) => i && expect(m.corner).not.toBe(moves[i - 1].corner));
    const state = BubbloidState.solved();
    moves.forEach((m) => state.apply(m));
    // A uniformly random position leaves about 87 of the 116 stickers off their face.
    expect(state.wrongStickers()).toBeGreaterThan(60);
  });

  it('reproduces its position from the listed turns alone', () => {
    const moves = scrambleMoves(mulberry32(4));
    const a = BubbloidState.solved();
    moves.forEach((m) => a.apply(m));
    const b = BubbloidState.solved();
    parseSequence(moves.map(formatMove).join(' ')).forEach((m) => b.apply(m));
    for (let i = 0; i < PIECE_COUNT; i++) expect(b.pose(i)).toEqual(a.pose(i));
  });
});

describe('bubbloid notation', () => {
  it('reads moves, powers, groups and commutators', () => {
    const text = (s: string) => parseSequence(s).map(formatMove).join(' ');
    expect(text("ufr UBL' dfr2 DBL’")).toBe("UFR UBL' DFR' DBL'");
    expect(text('UFR3 FRU')).toBe('UFR');
    expect(text("(UFR UBL)' X 2")).toBe("UBL' UFR' UBL' UFR'");
    expect(text("(UFR UBL)'2")).toBe("UBL' UFR' UBL' UFR'");
    expect(text("(UFR UBL) X 2")).toBe('UFR UBL UFR UBL');
    expect(text("[UFR, UFL]")).toBe("UFR UFL UFR' UFL'");
    expect(text("[UFR, UFL]'")).toBe("UFL UFR UFL' UFR'");
  });

  it('rejects what it cannot read', () => {
    for (const bad of ['UF', 'UUR', '(UFR', 'UFR)', 'UFR, UFL', '[UFR', 'xyz']) {
      expect(() => parseSequence(bad)).toThrow();
    }
  });
});

describe('bubbloid example algorithms', () => {
  const changed = (text: string) => {
    const s = BubbloidState.solved();
    parseSequence(text).forEach((m) => s.apply(m));
    const identity = '1,0,0,0,1,0,0,0,1';
    return PIECES.filter((_, i) => pieceAt(s.point(i)) !== i || s.pose(i).m.join() !== identity).map((p) => p.kind).sort();
  };

  it('does what the names say', () => {
    const [cycle3, cycle5, pair] = EXAMPLES.map((e) => changed(e.text));
    expect(cycle3).toEqual(['wing', 'wing', 'wing']);
    expect(cycle5).toEqual(['wing', 'wing', 'wing', 'wing', 'wing']);
    expect(pair).toEqual(['inner', 'inner', 'inner', 'wing', 'wing', 'wing', 'wing', 'wing', 'wing']);
  });
});
