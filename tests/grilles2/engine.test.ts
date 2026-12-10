import { describe, expect, it } from 'vitest';
import { ARRANGEMENT, PIECES, PIECE_COUNT } from '../../src/grilles2/pieces';
import { gridIndex, gridPoint } from '../../src/grilles2/cells';
import { ALL_MOVES, FACE_NORMAL, type Move, inRegion, invertMove, turnPoint } from '../../src/grilles2/geometry';
import { ALGORITHMS, formatMove, parseSequence } from '../../src/grilles2/notation';
import { scrambleMoves, scrambleSteps, rotated } from '../../src/grilles2/scramble';
import { GrillesState } from '../../src/grilles2/state';
import { IDENTITY3, mat3Equal, mat3Vec, distance } from '../../src/puzzle/vec';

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

describe('algorithms (twistypuzzling\'s tutorial) do what solvers say they do', () => {
  const KIND = ['corner', 'sliver', 'tall', 'wedge', 'diagonal', 'diamond'];
  /** Pieces of each kind that left their place, and that stayed but turned. */
  function effect(text: string) {
    const s = GrillesState.solved();
    for (const m of parseSequence(text)) s.apply(m);
    const moved: Record<string, number> = {};
    const twisted: Record<string, number> = {};
    PIECES.forEach((p, i) => {
      const kind = KIND[p.shape];
      if (!kind || kind === 'diamond') return;
      if (distance(s.point(i), p.rep) > 1e-6) moved[kind] = (moved[kind] ?? 0) + 1;
      else if (!mat3Equal(s.pose(i), IDENTITY3, 1e-6)) twisted[kind] = (twisted[kind] ?? 0) + 1;
    });
    return { moved, twisted };
  }

  it('"down down up up" moves three inner edges and nothing else', () => {
    for (const alg of ['[UFR, UFL]', "[UFR', UFL']", "[UFR, UFL']"]) {
      expect(effect(alg)).toEqual({ moved: { wedge: 3 }, twisted: {} });
    }
  });

  it('the corner series cycles exactly three corners, either way round', () => {
    expect(effect("U R U' L' U R' U' L")).toEqual({ moved: { corner: 3 }, twisted: {} });
    expect(effect("U' L' U R U' L U R'")).toEqual({ moved: { corner: 3 }, twisted: {} });
  });

  it('a tip turn twists one corner and carries three small pieces (the single-corner case)', () => {
    expect(effect('ufr')).toEqual({ moved: { sliver: 3 }, twisted: { corner: 1 } });
  });

  it('a slice turn (deep without tip) moves the ring between the two cuts', () => {
    expect(effect("UFR ufr'")).toEqual({ moved: { tall: 3, wedge: 3, diagonal: 3 }, twisted: {} });
  });

  it('rotating an algorithm to another place keeps what it does', () => {
    const base = parseSequence("[UFR, UFL]");
    for (let r = 0; r < 24; r++) {
      expect(effect(rotated(base, r).map(formatMove).join(' '))).toMatchObject({ moved: { wedge: 3 } });
    }
  });
});

describe('the one-turn product photo', () => {
  // tools/grilles2: the ZiiCube photo after one deep corner turn and one tip turn of the same corner.
  // On the front face the corner square and the two small slivers show the colour of the top face,
  // while the pieces between the two cuts show the colour of the right face.
  it('has the tip and the ring between the cuts coming from different faces', () => {
    const s = GrillesState.solved();
    for (const m of parseSequence('UFR ufr')) s.apply(m);
    const seen: Record<string, Set<string>> = {};
    const KIND = ['corner', 'sliver', 'tall', 'wedge', 'diagonal'];
    PIECES.forEach((p, i) => {
      const kind = KIND[p.shape];
      p.colors.forEach((colour) => {
        const shows = mat3Vec(s.pose(i), FACE_NORMAL[colour]);
        if (shows[2] > 0.5 && colour !== 'F') (seen[kind] ??= new Set()).add(colour);
      });
    });
    expect([...seen.corner]).toEqual(['U']);
    expect([...seen.sliver]).toEqual(['U']);
    expect([...seen.tall]).toEqual(['R']);
    expect([...seen.wedge]).toEqual(['R']);
    expect([...seen.diagonal]).toEqual(['R']);
  });
});

describe('scramble', () => {
  it('a scramble and its inverse return to solved', () => {
    const moves = scrambleMoves(rng(7));
    const s = GrillesState.solved();
    for (const m of moves) s.apply(m);
    expect(s.isSolved()).toBe(false);
    for (const m of [...moves].reverse()) s.apply(invertMove(m));
    expect(s.isSolved()).toBe(true);
  });

  it('mixes the puzzle, and no random turn repeats or cancels its neighbour', () => {
    const key = (m: Move) => (m.kind === 'face' ? m.face : `${m.depth}${m.corner}`);
    for (let seed = 1; seed <= 20; seed++) {
      const steps = scrambleSteps(rng(seed));
      const moves = steps.flatMap((x) => x.moves);
      const s = GrillesState.solved();
      for (const m of moves) s.apply(m);
      expect(s.wrongStickers()).toBeGreaterThan(110);
      // inside an algorithm a face may turn twice (a half turn); everywhere else, never
      const from = steps.flatMap((x, k) => x.moves.map(() => (x.algorithm ? k : -1)));
      for (let i = 1; i < moves.length; i++) {
        if (from[i] >= 0 && from[i] === from[i - 1]) continue;
        expect(key(moves[i - 1])).not.toBe(key(moves[i]));
      }
    }
  });

  it('is random runs with every published algorithm mixed in, each listed whole', () => {
    const steps = scrambleSteps(rng(3));
    const used = steps.filter((x) => x.algorithm).map((x) => x.algorithm);
    for (const a of ALGORITHMS) expect(used.includes(a.name)).toBe(a.scramble);
    for (const step of steps) {
      if (!step.algorithm) continue;
      const alg = ALGORITHMS.find((a) => a.name === step.algorithm)!;
      expect(step.moves.length).toBe(parseSequence(alg.text).length);
    }
    // the listed text, brackets and all, parses back to the same turns
    const text = steps.map((x) => (x.algorithm ? `(${x.moves.map(formatMove).join(' ')})` : x.moves.map(formatMove).join(' '))).join(' ');
    expect(parseSequence(text)).toEqual(steps.flatMap((x) => x.moves));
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
    for (const e of ALGORITHMS) {
      const s = GrillesState.solved();
      for (const m of parseSequence(e.text)) s.apply(m);
      expect(s.isSolved(), e.name).toBe(false);
    }
  });
});
