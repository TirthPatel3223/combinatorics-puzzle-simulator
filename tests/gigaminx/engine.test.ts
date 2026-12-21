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
  type Move,
  MUL,
  SOLID_HALFSPACES,
  adjacent,
  faceIndex,
  faceOfPoint,
  invertMove,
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

  it('turns every face with order 5, and opposite faces commute', () => {
    for (let f = 0; f < 12; f++) {
      const m: Move = { face: f, k: 1 };
      expect(signature(run([m]))).not.toBe(SOLVED);
      expect(signature(run([m, m, m, m, m]))).toBe(SOLVED);
      const o: Move = { face: opposite(f), k: 2 };
      expect(signature(run([m, o]))).toBe(signature(run([o, m])));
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

  it('a face turn carries 31 pieces: the face and the rim of its neighbours', () => {
    const kinds = GigaminxState.solved().members({ face: faceIndex('F') }).map((i) => PIECES[i].kind);
    const count = Object.fromEntries(PIECE_KINDS.map((k) => [k, kinds.filter((x) => x === k).length]));
    expect(count).toEqual({ centre: 1, tcentre: 5, xcentre: 5, edge: 5, wing: 10, corner: 5 });
  });
});

describe('moves', () => {
  it('a random walk and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 400; i++) walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)] });
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(SOLVED);
    expect(s.isSolved()).toBe(true);
  });

  it('face turns never move a centre piece off its face', () => {
    const s = run(scrambleMoves(seeded(9)));
    PIECES.forEach((p, i) => {
      if (p.kind !== 'centre' && p.kind !== 'tcentre' && p.kind !== 'xcentre') return;
      expect(faceOfPoint(s.point(i)), `${p.kind} ${i}`).toBe(faceOfPoint(p.rep));
    });
  });
});

describe('notation', () => {
  it('reads faces and counts', () => {
    expect(parseSequence("U R2 BR' DBL3 L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "L'"]);
    expect(parseSequence('B R').map(formatMove)).toEqual(['B', 'R']);
    expect(parseSequence('BR').map(formatMove)).toEqual(['BR']);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(parseSequence('[R, U]').map(formatMove)).toEqual(['R', 'U', "R'", "U'"]);
    expect(parseSequence("(R U)'").map(formatMove)).toEqual(["U'", "R'"]);
  });

  it('refuses every move that is not a face turn, and whatever else it cannot read', () => {
    for (const bad of ['2R', 'r', 'Rw', '3Rw', 'y', "y2'", 'R++', 'D--', 'r+', 'BR++', 'Q', '(R U', 'R U)', '[R, U, F]']) {
      expect(() => parseSequence(bad), bad).toThrow();
    }
    expect(() => parseSequence('R Rw')).toThrow(/faces only/);
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let f = 0; f < 12; f++) {
      for (const k of [-2, -1, 1, 2]) {
        const m: Move = { face: f, k };
        expect(parseSequence(formatMove(m)), formatMove(m)).toEqual([m]);
      }
    }
  });

  it('undoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = GigaminxState.solved();
    for (const m of parseSequence("R U F' DBL2 BR2' D")) {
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

  it('all parse; the sexy move has order 6, and the commutator moves 4 corners, 3 edges and 6 wings', () => {
    for (const e of EXAMPLES) expect(() => parseSequence(e.text), e.name).not.toThrow();
    const sexy = example('Sexy move');
    const s = GigaminxState.solved();
    for (let n = 1; n <= 6; n++) {
      for (const m of sexy) s.apply(m);
      expect(s.isSolved(), `after ${n}`).toBe(n === 6);
    }
    expect(run(example('Sexy ×6')).isSolved()).toBe(true);
    expect(offSlot(run(example('Commutator')))).toEqual({ centre: 0, tcentre: 0, xcentre: 0, edge: 3, wing: 6, corner: 4 });
  });
});

describe('scramble', () => {
  it('is lines of random face turns, no face twice in a row', () => {
    const lines = scrambleLines(seeded(11));
    expect(lines.length).toBeGreaterThanOrEqual(6);
    const all = lines.flat();
    for (const line of lines) expect(line).toHaveLength(MOVES_PER_LINE);
    all.forEach((m, i) => {
      expect([-2, -1, 1, 2]).toContain(m.k);
      if (i > 0) expect(m.face).not.toBe(all[i - 1].face);
      if (i > 1 && opposite(m.face) === all[i - 1].face) expect(m.face).not.toBe(all[i - 2].face);
    });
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

  it('mixes: edges, wings and corners leave their slots, centre pieces stay on their face', () => {
    let wrong = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers() / STICKER_COUNT / 6;
      const off = offSlot(s);
      for (const k of ['edge', 'wing', 'corner'] as const) expect(off[k] / COUNT[k], k).toBeGreaterThan(0.7);
    }
    // tools/gigaminx/mixing.gen.ts: 59% on the plateau, the 240 edge, wing and corner stickers 11/12 off
    expect(wrong).toBeGreaterThan(0.55);
  });
});
