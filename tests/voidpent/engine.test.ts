import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { dot, normalize, scale } from '../../src/puzzle/vec';
import { SCRAMBLE } from '../../src/voidpent/config';
import {
  FACES,
  FACE_COUNT,
  GROUP,
  type Move,
  VERTICES,
  axisOf,
  faceIndex,
  invertMove,
  moveElement,
  opposite,
} from '../../src/voidpent/geometry';
import { PAIRS, measure } from '../../src/voidpent/mixing';
import { formatMove, invertSequence, parseSequence } from '../../src/voidpent/notation';
import { faceOnRay } from '../../src/voidpent/pick';
import { DOT_STICKERS, FACE_STICKERS, PIECES, PIECE_COUNT } from '../../src/voidpent/pieces';
import { scrambleMoves, seeded } from '../../src/voidpent/scramble';
import { VoidState } from '../../src/voidpent/state';

const groupTurn = (face: number, k: number) => moveElement({ face, k });
const run = (moves: readonly Move[], state = VoidState.solved()) => {
  for (const m of moves) state.apply(m);
  return state;
};
const changed = (s: VoidState) => {
  const { rotation } = s.bestFit(true);
  const off = PIECES.filter((_, i) => s.poseIndex(i) !== rotation);
  return { centres: off.filter((p) => p.kind === 'centre').length, corners: off.filter((p) => p.kind === 'corner').length };
};

describe('pieces', () => {
  it('has 12 centres and 20 corners with 72 face stickers and 60 dots', () => {
    expect(PIECE_COUNT).toBe(32);
    expect(PIECES.filter((p) => p.kind === 'centre')).toHaveLength(12);
    expect(VERTICES).toHaveLength(20);
    expect(FACE_STICKERS).toBe(72);
    expect(DOT_STICKERS).toBe(60);
    // a face carries its ring and five corner triangles, and five dots of its colour sit on its neighbours' walls
    for (let f = 0; f < FACE_COUNT; f++) {
      const home = PIECES.flatMap((p) => p.stickers).filter((s) => s.home === f);
      expect([home.filter((s) => s.kind === 'ring').length, home.filter((s) => s.kind === 'tip').length, home.filter((s) => s.kind === 'dot').length]).toEqual([1, 5, 5]);
    }
  });

  it('has 60 centre-corner and 30 corner-corner neighbour pairs', () => {
    expect(PAIRS.filter((p) => p.kind === 'centre-corner')).toHaveLength(60);
    expect(PAIRS.filter((p) => p.kind === 'corner-corner')).toHaveLength(30);
  });
});

describe('moves', () => {
  it('turns half the puzzle: 6 centres and 10 corners, and no piece lies on a cut', () => {
    for (const s of [VoidState.solved(), run(scrambleMoves(seeded(5), 25))]) {
      for (let face = 0; face < FACE_COUNT; face++) {
        const members = s.members({ face });
        expect(members.filter((i) => PIECES[i].kind === 'centre')).toHaveLength(6);
        expect(members.filter((i) => PIECES[i].kind === 'corner')).toHaveLength(10);
        for (let i = 0; i < PIECE_COUNT; i++) expect(Math.abs(dot(FACES[face].n, s.point(i)))).toBeGreaterThan(0.1);
      }
    }
  });

  it('has order five on every face', () => {
    for (let face = 0; face < FACE_COUNT; face++) {
      const s = run([{ face, k: 1 }]);
      expect(s.isSolved()).toBe(false);
      run(Array.from({ length: 4 }, () => ({ face, k: 1 })), s);
      expect(PIECES.every((_, i) => s.poseIndex(i) === 0)).toBe(true);
    }
  });

  it('counts a turn of one half and the matching turn of the other as the whole puzzle held differently', () => {
    for (let face = 0; face < FACE_COUNT; face++) {
      for (const k of [1, -1, 2, -2]) {
        const s = run([{ face, k }, { face: opposite(face), k }]);
        const g = groupTurn(face, k);
        // opposite face -k is its half turned k as seen from this face, so together they are the whole turned
        const whole = run([{ face, k }, { face: opposite(face), k: -k }]);
        expect(whole.isSolved(true)).toBe(true);
        expect(PIECES.every((_, i) => whole.poseIndex(i) === g)).toBe(true);
        expect(s.isSolved()).toBe(false);
      }
    }
    expect(GROUP).toHaveLength(60);
  });

  it('sees a twisted centre only with the dots on', () => {
    const s = VoidState.solved();
    const poses = (s as unknown as { poses: Int16Array }).poses;
    poses[faceIndex('U')] = groupTurn(faceIndex('U'), 1);
    expect(s.isSolved(false)).toBe(true);
    expect(s.isSolved(true)).toBe(false);
    expect(s.wrongStickers(true)).toBe(5);
  });

  it('round-trips notation', () => {
    const moves = scrambleMoves(seeded(3), 30);
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    expect(parseSequence('[R, U]')).toEqual(parseSequence("R U R' U'"));
    expect(() => parseSequence('R++')).toThrow(/faces only/);
  });

  it('undoes a long random walk, directly and through the history', () => {
    const moves = scrambleMoves(seeded(9), 80);
    expect(run(invertSequence(moves), run(moves)).isSolved()).toBe(true);
    const history = new MoveHistory<Move>(invertMove);
    const s = VoidState.solved();
    for (const m of moves) {
      history.push(m);
      s.apply(m);
    }
    while (history.canUndo) s.apply(history.undo()!);
    expect(PIECES.every((_, i) => s.poseIndex(i) === 0)).toBe(true);
  });
});

describe('example algorithms', () => {
  it('move exactly what the panel says', () => {
    expect(changed(run(parseSequence('[U2, B2]3')))).toEqual({ centres: 0, corners: 4 });
    expect(changed(run(parseSequence("[[R, L'], B]")))).toEqual({ centres: 0, corners: 7 });
    expect(run(parseSequence("U D'")).isSolved()).toBe(true);
  });
});

describe('scramble', () => {
  it('is deterministic for a seed, never turns one axis twice running, and replays from its text', () => {
    const a = scrambleMoves(seeded(42));
    expect(a).toEqual(scrambleMoves(seeded(42)));
    expect(a).toHaveLength(SCRAMBLE.moves);
    for (let i = 1; i < a.length; i++) expect(axisOf(a[i].face)).not.toBe(axisOf(a[i - 1].face));
    const again = run(parseSequence(a.map(formatMove).join(' ')));
    const s = run(a);
    expect(PIECES.every((_, i) => s.poseIndex(i) === again.poseIndex(i))).toBe(true);
    expect(run(invertSequence(a), s).isSolved()).toBe(true);
  });

  it('mixes every kind of piece and every side', () => {
    const all = Array.from({ length: 200 }, (_, seed) => measure(run(scrambleMoves(seeded(seed + 1)))));
    const mean = (f: (m: (typeof all)[number]) => number) => all.reduce((a, m) => a + f(m), 0) / all.length;
    expect(mean((m) => m.offHome)).toBeGreaterThan(0.88);
    expect(mean((m) => m.together['centre-corner'])).toBeLessThan(0.04);
    expect(mean((m) => m.together['corner-corner'])).toBeLessThan(0.04);
    expect(Math.max(...all.map((m) => m.largestChunk))).toBeLessThanOrEqual(4);
    expect(Math.min(...all.map((m) => m.calmestSide))).toBeGreaterThan(0);
  });
});

describe('picking', () => {
  it('takes the face the ray enters, even down a hole', () => {
    for (let f = 0; f < FACE_COUNT; f++) {
      const n = FACES[f].n;
      expect(faceOnRay(scale(n, 6), scale(n, -1))).toBe(f);
      const tilted = normalize([-n[0] + 0.02, -n[1], -n[2]]);
      expect(faceOnRay(scale(n, 6), tilted)).toBe(f);
    }
    expect(faceOnRay([0, 0, 6], [0, 1, 0])).toBeNull();
  });
});
