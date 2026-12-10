import { describe, expect, it } from 'vitest';
import { ARRANGEMENT, PIECES, PIECE_COUNT } from '../../src/grilles2/pieces';
import { gridIndex, gridPoint } from '../../src/grilles2/cells';
import { ALL_MOVES, type Move, inRegion, invertMove, turnPoint } from '../../src/grilles2/geometry';
import { EXAMPLES, formatMove, parseSequence } from '../../src/grilles2/notation';
import { scrambleMoves } from '../../src/grilles2/scramble';
import { GrillesState } from '../../src/grilles2/state';
import { IDENTITY3, mat3Equal, distance } from '../../src/puzzle/vec';

/** A fixed random source, so the test is repeatable. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('no turn cuts a piece', () => {
  it('every piece lies wholly inside or wholly outside each move region', () => {
    for (const m of ALL_MOVES) {
      for (const p of PIECES) {
        const pts = ARRANGEMENT.cells[p.cell].points;
        const side = inRegion(gridPoint(pts[0]), m);
        for (const idx of pts) {
          if (inRegion(gridPoint(idx), m) !== side) {
            throw new Error(`${formatMove(m)} cuts the piece in cell ${p.cell}`);
          }
        }
      }
    }
  });

  it('every turn carries each piece onto exactly one other piece', () => {
    const cellOf = new Int32Array(72 ** 3).fill(-1);
    for (const c of ARRANGEMENT.cells) for (const idx of c.points) cellOf[idx] = c.id;
    let bad = 0;
    let checked = 0;
    for (const m of ALL_MOVES) {
      for (const p of PIECES) {
        const pts = ARRANGEMENT.cells[p.cell].points;
        if (!inRegion(gridPoint(pts[0]), m)) continue;
        // Every 7th point is enough to see the whole piece move (the grid is symmetric under the turn).
        let target = -2;
        for (let k = 0; k < pts.length; k += 7) {
          const q = gridIndex(turnPoint(gridPoint(pts[k]), m));
          const c = q < 0 ? -1 : cellOf[q];
          if (target === -2) target = c;
          if (c !== target) bad++;
          checked++;
        }
        if (target < 0 || ARRANGEMENT.cells[target].points.length !== pts.length) bad++;
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(bad).toBe(0);
  }, 120_000);
});

describe('move orders', () => {
  it('a face turn has order 4, a corner turn order 3', () => {
    for (const m of ALL_MOVES) {
      const order = m.kind === 'face' ? 4 : 3;
      const s = GrillesState.solved();
      for (let k = 0; k < order; k++) s.apply(m);
      for (let i = 0; i < PIECE_COUNT; i++) {
        expect(mat3Equal(s.pose(i), IDENTITY3, 1e-6)).toBe(true);
        expect(distance(s.point(i), PIECES[i].rep)).toBeLessThan(1e-9);
      }
    }
  });

  it('a move undone by its inverse returns to solved', () => {
    for (const m of ALL_MOVES) {
      const s = GrillesState.solved();
      s.apply(m);
      s.apply(invertMove(m));
      expect(s.isSolved()).toBe(true);
    }
  });
});

describe('scramble', () => {
  it('a random run and its inverse return to solved', () => {
    const moves = scrambleMoves(rng(7), 80);
    const s = GrillesState.solved();
    for (const m of moves) s.apply(m);
    expect(s.isSolved()).toBe(false);
    for (const m of [...moves].reverse()) s.apply(invertMove(m));
    expect(s.isSolved()).toBe(true);
  });

  it('a scramble leaves stickers off their faces and is never the same turn twice running', () => {
    const moves = scrambleMoves(rng(11), 100);
    const s = GrillesState.solved();
    for (const m of moves) s.apply(m);
    expect(s.wrongStickers()).toBeGreaterThan(0);
    for (let i = 1; i < moves.length; i++) {
      const a = moves[i - 1];
      const b = moves[i];
      const key = (m: Move) => (m.kind === 'face' ? m.face : `c${m.corner}`);
      expect(key(a) === key(b)).toBe(false);
    }
  });
});

describe('notation', () => {
  it('every move formats and parses back to itself', () => {
    for (const m of ALL_MOVES) {
      expect(parseSequence(formatMove(m))).toEqual([m]);
    }
  });

  it('counts a half turn as two quarter turns and a triple turn as the inverse', () => {
    expect(parseSequence('R2')).toHaveLength(2);
    expect(parseSequence("R3")).toEqual([{ kind: 'face', face: 'R', dir: -1 }]);
    expect(parseSequence("R'")).toEqual([{ kind: 'face', face: 'R', dir: -1 }]);
    expect(parseSequence('UFR2')).toEqual(parseSequence("UFR'"));
  });

  it('expands commutators and repeats', () => {
    expect(parseSequence('[R, UFR]')).toHaveLength(4);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(() => parseSequence('RR')).not.toThrow();
  });

  it('rejects mixed case corners and unknown corners', () => {
    expect(() => parseSequence('UfR')).toThrow();
    expect(() => parseSequence('UFX')).toThrow();
  });

  it('every example algorithm changes the solved puzzle', () => {
    for (const e of EXAMPLES) {
      const s = GrillesState.solved();
      for (const m of parseSequence(e.text)) s.apply(m);
      expect(s.isSolved(), e.name).toBe(false);
    }
  });
});
