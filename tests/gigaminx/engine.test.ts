import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { halfSpace } from '../../src/puzzle/planes';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { dot } from '../../src/puzzle/vec';
import { CUT_INNER, CUT_OUTER } from '../../src/gigaminx/config';
import {
  FACES,
  FACE_COUNT,
  GROUP_SIZE,
  MASK,
  type Move,
  MUL,
  SOLID_HALFSPACES,
  adjacent,
  faceIndex,
  invertMove,
  moveElement,
  opposite,
  slabOf,
} from '../../src/gigaminx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/gigaminx/notation';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT, cells } from '../../src/gigaminx/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/gigaminx/scramble';
import { GigaminxState } from '../../src/gigaminx/state';
import { EXAMPLES } from '../../src/gigaminx/ui/panel';

const run = (moves: readonly Move[]): GigaminxState => {
  const s = GigaminxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

/** Everything the state records, to compare two states exactly. */
const signature = (s: GigaminxState): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');
const SOLVED = signature(GigaminxState.solved());

/** Pieces of each kind that a state has moved off their home slot. */
const offSlot = (s: GigaminxState) => {
  const out = Object.fromEntries(PIECE_KINDS.map((k) => [k, 0])) as Record<(typeof PIECE_KINDS)[number], number>;
  PIECES.forEach((p, i) => {
    const a = s.point(i);
    if (Math.hypot(a[0] - p.rep[0], a[1] - p.rep[1], a[2] - p.rep[2]) > 1e-6) out[p.kind]++;
  });
  return out;
};

describe('geometry', () => {
  it('has the 60 rotations of the dodecahedron, and its 12 faces', () => {
    expect(GROUP_SIZE).toBe(60);
    expect(FACE_COUNT).toBe(12);
    for (let f = 0; f < 12; f++) {
      expect([...FACES.keys()].filter((g) => adjacent(f, g))).toHaveLength(5);
      expect(opposite(opposite(f))).toBe(f);
    }
    for (let a = 0; a < 60; a++) expect(new Set(Array.from({ length: 60 }, (_, b) => MUL[a * 60 + b])).size).toBe(60);
  });

  it('cuts at depths that give the Gigaminx (inner cut no deeper than 1/φ, where 30 extra pieces appear)', () => {
    expect(CUT_INNER).toBeGreaterThanOrEqual((Math.sqrt(5) - 1) / 2);
    // the middle edge stays a triangle: the inner cuts of its two neighbours meet within 3 mm of its edge
    const r = 0.8981 / (2 * Math.tan(Math.PI / 5));
    const meet = (r - (1 - CUT_INNER) / Math.sin(Math.acos(1 / Math.sqrt(5)))) / Math.cos((2 * Math.PI) / 5);
    expect(meet - r).toBeGreaterThan(0);
    expect((meet - r) * 47).toBeLessThan(3);
    expect(CUT_OUTER).toBeGreaterThan(CUT_INNER);
    expect(CUT_OUTER).toBeLessThan(1);
  });

  it('turns every layer with order 5, and turns about one axis commute', () => {
    for (let f = 0; f < 12; f++) {
      for (const mask of [MASK.face, MASK.slice, MASK.wide, 0b00100]) {
        const m: Move = { face: f, k: 1, mask };
        expect(signature(run([m]))).not.toBe(SOLVED);
        expect(signature(run([m, m, m, m, m]))).toBe(SOLVED);
      }
      const a: Move = { face: f, k: 1, mask: MASK.slice };
      const b: Move = { face: opposite(f), k: 2, mask: MASK.wide };
      expect(signature(run([a, b]))).toBe(signature(run([b, a])));
    }
  });
});

describe('pieces', () => {
  it('has 12 centres, 60 T-centres, 60 X-centres, 30 edges, 60 wings, 20 corners: 31 stickers a face', () => {
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind), kind).toHaveLength(COUNT[kind]);
    expect(PIECE_COUNT).toBe(242);
    expect(STICKER_COUNT).toBe(372);
    for (let f = 0; f < 12; f++) {
      expect(PIECES.flatMap((p) => p.stickers).filter((s) => s.face === f), FACES[f].name).toHaveLength(31);
    }
    const stickers = { centre: 1, tcentre: 1, xcentre: 1, edge: 2, wing: 2, corner: 3 };
    for (const p of PIECES) expect(p.stickers).toHaveLength(stickers[p.kind]);
  });

  it('with the core, fills the dodecahedron exactly', () => {
    const solid = polyhedronFromPlanes(SOLID_HALFSPACES)!;
    const core = polyhedronFromPlanes(FACES.map((f) => halfSpace(f.n, CUT_OUTER)))!;
    const sum = PIECES.reduce((v, p) => v + p.poly.volume, 0) + core.volume;
    expect(sum / solid.volume).toBeCloseTo(1, 6);
  });

  it('has no other cell: whatever does not reach the surface lies inside the core', () => {
    const all = cells(CUT_OUTER, CUT_INNER, false);
    const surface = all.filter((c) => c.faces.some((f) => Math.abs(f.plane.d - 1) < 1e-9));
    expect(surface).toHaveLength(PIECE_COUNT);
    for (const c of all) {
      if (surface.includes(c)) continue;
      for (const f of FACES) expect(Math.abs(dot(f.n, c.centroid))).toBeLessThan(CUT_OUTER);
    }
    // below 1/φ the inner cuts of two neighbours cross inside the face and 30 more pieces appear
    const deeper = cells(CUT_OUTER, 0.61);
    expect(deeper.length).toBeGreaterThan(PIECE_COUNT);
  });

  it('puts every piece wholly inside one slab of every axis, so no turn ever cuts through a piece', () => {
    const bounds = [Infinity, CUT_OUTER, CUT_INNER, -CUT_INNER, -CUT_OUTER, -Infinity];
    for (const [i, p] of PIECES.entries()) {
      for (let f = 0; f < 12; f++) {
        const s = slabOf(p.rep, f);
        for (const v of p.poly.vertices) {
          const t = dot(FACES[f].n, v);
          expect(t, `piece ${i} face ${FACES[f].name}`).toBeLessThanOrEqual(bounds[s] + 1e-9);
          expect(t, `piece ${i} face ${FACES[f].name}`).toBeGreaterThanOrEqual(bounds[s + 1] - 1e-9);
        }
      }
    }
  });

  it('a face layer holds 31 pieces, the second layer 20, the two together 51', () => {
    const count = (mask: number) => {
      const kinds = GigaminxState.solved().members({ face: faceIndex('F'), mask }).map((i) => PIECES[i].kind);
      return Object.fromEntries(PIECE_KINDS.map((k) => [k, kinds.filter((x) => x === k).length]));
    };
    expect(count(MASK.face)).toEqual({ centre: 1, tcentre: 5, xcentre: 5, edge: 5, wing: 10, corner: 5 });
    expect(count(MASK.slice)).toEqual({ centre: 0, tcentre: 5, xcentre: 10, edge: 0, wing: 5, corner: 0 });
    const wide = count(MASK.wide);
    expect(Object.values(wide).reduce((a, b) => a + b, 0)).toBe(51);
  });
});

describe('moves', () => {
  it('a random walk of every kind of turn and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 400; i++) {
      const mask = 1 + Math.floor(rng() * 31);
      walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)], mask });
    }
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(SOLVED);
    expect(s.isSolved()).toBe(true);
  });

  it('R++ is a turn of L then the whole puzzle turned about L; r++ the same with L\'s two layers', () => {
    for (const [text, held, layers] of [
      ['R++', 'L', MASK.face],
      ['r--', 'L', MASK.wide],
      ['D+', 'U', MASK.face],
      ['d++', 'U', MASK.wide],
    ] as const) {
      const [m] = parseSequence(text);
      expect(m.face).toBe(faceIndex(held));
      // holding `layers` and turning the rest by k is turning `layers` by -k, then everything by k
      const plain = run([{ face: m.face, k: -m.k, mask: layers }]);
      const whole = moveElement({ face: m.face, k: m.k, mask: MASK.all });
      const s = run([m]);
      for (let i = 0; i < PIECE_COUNT; i++) expect(s.poseIndex(i), `${text} piece ${i}`).toBe(MUL[whole * 60 + plain.poseIndex(i)]);
      expect(s.wrongStickers()).toBe(plain.wrongStickers());
    }
    expect(signature(run(parseSequence('R++ d-- d++ R--')))).toBe(SOLVED);
  });

  it('y turns the whole puzzle and leaves it solved however it is held', () => {
    const s = run(parseSequence("y y2' y'"));
    expect(signature(s)).not.toBe(SOLVED);
    expect(s.isSolved()).toBe(true);
    expect(s.wrongStickers()).toBe(0);
  });
});

describe('notation', () => {
  it('reads faces, slices, wide turns, counts, Pochmann moves and y', () => {
    expect(parseSequence("U R2 BR' DBL3 L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "L'"]);
    expect(parseSequence("2R 2DBL' r Rw' br2 3Rw 3R").map(formatMove)).toEqual(['2R', "2DBL'", 'r', "r'", 'br2', '3Rw', '3R']);
    expect(parseSequence('R++ D-- r+ d- R- D+').map(formatMove)).toEqual(['R++', 'D--', 'r+', 'd-', 'R-', 'D+']);
    expect(parseSequence("y y2 y' y2'").map(formatMove)).toEqual(['y', 'y2', "y'", "y2'"]);
    expect(parseSequence('d r').map(formatMove)).toEqual(['d', 'r']);
    expect(parseSequence('dr').map(formatMove)).toEqual(['dr']);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R u)3')).toHaveLength(6);
    expect(parseSequence('[2R, U]').map(formatMove)).toEqual(['2R', 'U', "2R'", "U'"]);
    expect(parseSequence("(R u)'").map(formatMove)).toEqual(["u'", "R'"]);
  });

  it('rejects what it cannot read', () => {
    for (const bad of ['Q', 'F++', 'u++', "R++'", '2R++', 'Dr', '2r', 'y++', '(R U', 'R U)', '[R, U, F]']) {
      expect(() => parseSequence(bad), bad).toThrow();
    }
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let f = 0; f < 12; f++) {
      for (const k of [-2, -1, 1, 2]) {
        for (const mask of [MASK.face, MASK.slice, MASK.wide, 0b00100, 0b00111]) {
          const m: Move = { face: f, k, mask };
          expect(parseSequence(formatMove(m)), formatMove(m)).toEqual([m]);
        }
      }
    }
  });

  it('undoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = GigaminxState.solved();
    for (const m of parseSequence("R u 2F' DBL2 R++ d-- y")) {
      h.push(m);
      s.apply(m);
    }
    expect(s.isSolved()).toBe(false);
    for (;;) {
      const m = h.undo();
      if (!m) break;
      s.apply(m);
    }
    expect(signature(s)).toBe(SOLVED);
  });
});

describe('panel examples', () => {
  const example = (name: string) => parseSequence(EXAMPLES.find((e) => e.name === name)!.text);

  it('all parse, and the sexy move and its wide version have order 6', () => {
    for (const e of EXAMPLES) expect(() => parseSequence(e.text), e.name).not.toThrow();
    for (const name of ['Sexy move', 'Wide sexy ×6']) {
      const seq = name === 'Sexy move' ? example(name) : parseSequence("r u r' u'");
      const s = GigaminxState.solved();
      for (let n = 1; n <= 6; n++) {
        for (const m of seq) s.apply(m);
        expect(s.isSolved(), `${name} after ${n}`).toBe(n === 6);
      }
    }
    expect(run(example('Wide sexy ×6')).isSolved()).toBe(true);
  });

  it('the slice commutator moves only centre pieces and wings: 3 T, 5 X, 5 wings', () => {
    expect(offSlot(run(example('Slice commutator')))).toEqual({ centre: 0, tcentre: 3, xcentre: 5, edge: 0, wing: 5, corner: 0 });
  });
});

describe('scramble', () => {
  it("is csTimer's format: lines of ten R/r and D/d turns, then y", () => {
    const lines = scrambleLines(seeded(11));
    expect(lines.length).toBeGreaterThanOrEqual(8);
    for (const line of lines) {
      expect(line).toHaveLength(MOVES_PER_LINE + 1);
      line.slice(0, MOVES_PER_LINE).forEach((m, i) => {
        expect(m.face).toBe(faceIndex(i % 2 === 0 ? 'L' : 'U'));
        expect([MASK.pochmann, MASK.pochmannWide]).toContain(m.mask);
        expect([-2, -1, 1, 2]).toContain(m.k);
        expect(formatMove(m)).toMatch(i % 2 === 0 ? /^[Rr](\+\+|--|\+|-)$/ : /^[Dd](\+\+|--|\+|-)$/);
      });
      expect(formatMove(line[MOVES_PER_LINE])).toMatch(/^y(2?'?)$/);
    }
  });

  it('is deterministic for a seed, replays from its text, and undoes to solved', () => {
    const a = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(a);
    expect(scrambleMoves(seeded(6))).not.toEqual(a);
    const text = a.map(formatMove).join(' ');
    const s = run(parseSequence(text));
    expect(signature(s)).toBe(signature(run(a)));
    for (const m of invertSequence(parseSequence(text))) s.apply(m);
    expect(s.isSolved()).toBe(true);
  });

  it('mixes: most stickers end off their face, and every kind of piece is moved', () => {
    let wrong = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers() / STICKER_COUNT / 6;
      const off = offSlot(s);
      for (const k of ['tcentre', 'xcentre', 'edge', 'wing', 'corner'] as const) expect(off[k] / COUNT[k], k).toBeGreaterThan(0.7);
    }
    // tools/gigaminx/mixing.gen.ts: 87% on the plateau (best way of holding the puzzle)
    expect(wrong).toBeGreaterThan(0.83);
  });
});
