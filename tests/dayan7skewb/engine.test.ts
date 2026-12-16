import { describe, expect, it } from 'vitest';
import { COMPY, TIP } from '../../src/dayan7skewb/config';
import { CORNERS, DEPTHS, type Depth, type Move, type TurnDir, inPart, invertMove, turnPoint } from '../../src/dayan7skewb/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/dayan7skewb/notation';
import { partAt } from '../../src/dayan7skewb/pick';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT, pieceAt } from '../../src/dayan7skewb/pieces';
import { diagonalOf, scrambleMoves } from '../../src/dayan7skewb/scramble';
import { CUBE_ROTATIONS, Dayan7SkewbState } from '../../src/dayan7skewb/state';
import { EXAMPLES } from '../../src/dayan7skewb/ui/panel';
import { FACE_IDS } from '../../src/puzzle/pieces';
import { dot, mat3Vec } from '../../src/puzzle/vec';

const ALL_MOVES: Move[] = CORNERS.flatMap((_, corner) =>
  DEPTHS.flatMap((depth) => ([1, -1] as TurnDir[]).map((dir) => ({ corner, depth, dir }))),
);

const key = (p: readonly number[]) => p.map((v) => Math.round(v * 1e4) + 0).join();
const HOME = new Map(PIECES.map((p, i) => [key(p.rep), i]));

const run = (moves: readonly Move[], from = Dayan7SkewbState.solved()) => {
  const s = from.clone();
  moves.forEach((m) => s.apply(m));
  return s;
};

/** Stickered pieces that are no longer in their own place, by kind. */
const displaced = (s: Dayan7SkewbState) =>
  PIECES.flatMap((p, i) => (p.stickers.length && key(s.point(i)) !== key(p.rep) ? [p.kind] : []));

const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('pieces', () => {
  it('has the cells the twenty cuts leave, 25 stickers on every face', () => {
    expect(PIECE_COUNT).toBe(102);
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind).length, kind).toBe(COUNT[kind]);
    expect(STICKER_COUNT).toBe(150);
    for (const face of FACE_IDS) {
      const on = PIECES.flatMap((p) => p.stickers.filter((s) => s.face === face));
      expect(on.length, face).toBe(25);
    }
  });

  it('fills the cube exactly', () => {
    expect(PIECES.reduce((v, p) => v + p.poly.volume, 0)).toBeCloseTo(8, 9);
    for (const p of PIECES) expect(pieceAt(p.rep)).toBe(PIECES.indexOf(p));
  });

  it('keeps every piece whole under every turn: no cut ever crosses a turning layer', () => {
    for (const move of ALL_MOVES) {
      for (const p of PIECES) {
        // every cut of the diagonal: all of a piece's vertices lie on one side or on it
        for (const level of [0, COMPY, TIP, -COMPY, -TIP]) {
          const s = p.poly.vertices.map((v) => dot(CORNERS[move.corner].vertex, v) - level);
          expect(Math.min(...s) < -1e-7 && Math.max(...s) > 1e-7).toBe(false);
        }
      }
    }
  });

  it('has the face pattern the photos show: 13 diamonds in a 5 + 8 + 0 lattice, 8 edge triangles, 4 corner triangles', () => {
    const top = PIECES.flatMap((p) => p.stickers.filter((s) => s.face === '+y').map((s) => [p.kind, s.polygon.length] as const));
    const count = (k: string) => top.filter(([x]) => x === k).length;
    expect([count('centre'), count('bar'), count('square'), count('corner'), count('edge'), count('tip')]).toEqual([
      1, 4, 4, 4, 8, 4,
    ]);
    expect(top.filter(([, n]) => n === 4)).toHaveLength(13);
    expect(top.filter(([, n]) => n === 3)).toHaveLength(12);
  });

  it('puts the grooves on a face at x ± y = ±1/3, ±1, ±5/3', () => {
    const lines = new Set<string>();
    for (const p of PIECES) {
      for (const s of p.stickers.filter((q) => q.face === '+z')) {
        for (const v of s.polygon) {
          const [u, w] = [Math.abs(v[0] + v[1]), Math.abs(v[0] - v[1])];
          for (const x of [u, w]) if (x < 2 - 1e-9) lines.add(x.toFixed(4));
        }
      }
    }
    for (const g of [1 / 3, 1, 5 / 3]) expect(lines.has(g.toFixed(4)), String(g)).toBe(true);
  });
});

describe('turns', () => {
  it('every turn permutes the pieces and has order three', () => {
    for (const move of ALL_MOVES) {
      const places = PIECES.map((p) => {
        if (!inPart(p.rep, move.corner, move.depth)) return key(p.rep);
        return key(turnPoint(p.rep, move));
      });
      expect(places.every((k) => HOME.has(k))).toBe(true);
      expect(new Set(places).size).toBe(PIECE_COUNT);
      expect(run([move, move, move]).isSolved()).toBe(true);
      expect(run([move, invertMove(move)]).isSolved()).toBe(true);
    }
  });

  it('carries the expected number of pieces at each depth', () => {
    const state = Dayan7SkewbState.solved();
    const size = (depth: Depth) => state.members({ corner: 0, depth }).length;
    expect(size('half')).toBe(size('compy') + size('slice'));
    expect(size('compy')).toBe(size('tip') + size('ring'));
    expect(size('inner')).toBe(size('ring') + size('slice'));
    expect(size('tip')).toBe(1);
    expect(size('half')).toBeLessThanOrEqual(PIECE_COUNT / 2);
    for (const depth of DEPTHS) for (let c = 0; c < 8; c++) expect(state.members({ corner: c, depth }).length).toBe(size(depth));
  });

  it('splits the stickered pieces into orbits of 12, the centres into 6 and the corners and tips into 4 + 4', () => {
    const seen = new Set<number>();
    const sizes: string[] = [];
    PIECES.forEach((p, i) => {
      if (!p.stickers.length || seen.has(i)) return;
      const orbit = [i];
      seen.add(i);
      for (const j of orbit) {
        for (const m of ALL_MOVES) {
          if (!inPart(PIECES[j].rep, m.corner, m.depth)) continue;
          const k = HOME.get(key(turnPoint(PIECES[j].rep, m)))!;
          if (!seen.has(k)) {
            seen.add(k);
            orbit.push(k);
          }
        }
      }
      sizes.push(`${p.kind} ${orbit.length}`);
    });
    expect(sizes.sort()).toEqual(
      ['bar 12', 'bar 12', 'centre 6', 'corner 4', 'corner 4', 'edge 12', 'edge 12', 'square 12', 'square 12', 'tip 4', 'tip 4'].sort(),
    );
  });
});

describe('solved', () => {
  it('ignores how the cube is held: a half and the opposite half the other way is still solved', () => {
    // UFR and DBL share a diagonal: turning both halves together turns the whole cube.
    const s = run(parseSequence("UFR DBL'"));
    expect(s.isSolved()).toBe(true);
    expect(displaced(s).length).toBeGreaterThan(0);
  });

  it('has 24 ways to hold the cube', () => {
    expect(CUBE_ROTATIONS).toHaveLength(24);
    expect(new Set(CUBE_ROTATIONS.map((r) => key(mat3Vec(r, [1, 2, 3])))).size).toBe(24);
  });

  it('counts a single turn as unsolved', () => {
    for (const move of ALL_MOVES) expect(run([move]).wrongStickers(), formatMove(move)).toBeGreaterThan(0);
  });

  it('is solved again after random turns and their inverse', () => {
    const moves = scrambleMoves(rng(7), 300);
    expect(run([...moves, ...invertSequence(moves)]).isSolved()).toBe(true);
  });
});

describe('algorithms', () => {
  it.each(EXAMPLES.map((e) => [e.name, e.text] as const))('%s moves exactly three pieces', (name, text) => {
    const kind = name.split(' ')[0].toLowerCase();
    const s = run(parseSequence(text));
    expect(displaced(s)).toEqual([kind, kind, kind]);
    expect(run(parseSequence(`(${text})3`)).isSolved()).toBe(true);
  });
});

describe('notation', () => {
  it('writes and reads every move', () => {
    for (const m of ALL_MOVES) expect(parseSequence(formatMove(m))).toEqual([m]);
  });

  it('keeps a count apart from the layer prefix', () => {
    expect(parseSequence('UFR 2UFL')).toEqual(parseSequence('UFR  2UFL'));
    expect(parseSequence('UFR 2UFL').map(formatMove)).toEqual(['UFR', '2UFL']);
    expect(parseSequence('UFR2 UFL').map(formatMove)).toEqual(["UFR'", 'UFL']);
    expect(parseSequence('2UFR2').map(formatMove)).toEqual(["2UFR'"]);
    expect(parseSequence('1-2UFR 2-3UFL 3UBR 1UBL').map(formatMove)).toEqual(['1-2UFR', '2-3UFL', '3UBR', 'ubl']);
    expect(parseSequence('1-3UFR').map(formatMove)).toEqual(['UFR']);
  });

  it('reads groups, inverses and commutators', () => {
    expect(parseSequence('(UFR ubl)2').map(formatMove)).toEqual(['UFR', 'ubl', 'UFR', 'ubl']);
    expect(parseSequence("(UFR ubl)'").map(formatMove)).toEqual(["ubl'", "UFR'"]);
    expect(parseSequence('[UFR, ubl]').map(formatMove)).toEqual(['UFR', 'ubl', "UFR'", "ubl'"]);
  });

  it('rejects what it cannot read', () => {
    for (const bad of ['XYZ', '2ufr', 'UfR', 'UFR)', '[UFR', 'UUU', '3-1UFR', '1-4UFR', '4UFR']) expect(() => parseSequence(bad), bad).toThrow();
  });
});

describe('scramble', () => {
  it('is 60 turns, never about the same diagonal twice running, using every depth', () => {
    const moves = scrambleMoves(rng(1));
    expect(moves).toHaveLength(60);
    moves.slice(1).forEach((m, i) => expect(diagonalOf(m.corner)).not.toBe(diagonalOf(moves[i].corner)));
    expect(new Set(moves.map((m) => m.depth)).size).toBe(DEPTHS.length);
    expect(run(moves).wrongStickers()).toBeGreaterThan(90);
  });

  it('pairs opposite corners on one diagonal', () => {
    expect(CORNERS.map((_, c) => diagonalOf(c)).sort()).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    CORNERS.forEach((c, i) => {
      const opposite = CORNERS.findIndex((o) => o.vertex.every((v, k) => v === -c.vertex[k]));
      expect(diagonalOf(opposite)).toBe(diagonalOf(i));
    });
  });
});

describe('clicking', () => {
  const state = Dayan7SkewbState.solved();
  const centre = PIECES.findIndex((p) => p.kind === 'centre' && p.stickers[0].face === '+z');

  it('turns the nearest corner that carries the clicked piece', () => {
    expect(partAt(state, centre, [0.2, 0.2, 1], 'half')).toEqual({ corner: 0, depth: 'half' });
    expect(partAt(state, centre, [-0.2, -0.2, 1], 'half')).toEqual({ corner: 5, depth: 'half' });
    expect(partAt(state, centre, [0.2, 0.2, 1], 'slice')).toEqual({ corner: 0, depth: 'slice' });
  });

  it('offers no tip or ring turn for a centre, which neither holds', () => {
    expect(partAt(state, centre, [0.2, 0.2, 1], 'tip')).toBeNull();
    expect(partAt(state, centre, [0.2, 0.2, 1], 'ring')).toBeNull();
  });
});
