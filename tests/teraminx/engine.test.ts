import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { halfSpace } from '../../src/puzzle/planes';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { dot } from '../../src/puzzle/vec';
import { CUTS } from '../../src/teraminx/config';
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
} from '../../src/teraminx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/teraminx/notation';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT, cells } from '../../src/teraminx/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/teraminx/scramble';
import { TeraminxState } from '../../src/teraminx/state';
import { EXAMPLES } from '../../src/teraminx/ui/panel';

const run = (moves: readonly Move[]): TeraminxState => {
  const s = TeraminxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

/** Everything the state records, to compare two states exactly. */
const signature = (s: TeraminxState): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');
const SOLVED = signature(TeraminxState.solved());

/** Pieces of each kind that a state has moved off their home slot. */
const offSlot = (s: TeraminxState) => {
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

  it('cuts at depths that give the Teraminx (the third no deeper than 1/φ, where 30 extra pieces appear)', () => {
    expect(CUTS[2]).toBeGreaterThanOrEqual((Math.sqrt(5) - 1) / 2);
    // the middle edge stays a triangle: the third cuts of its two neighbours meet within 3 mm of its edge
    const r = 0.8981 / (2 * Math.tan(Math.PI / 5));
    const meet = (r - (1 - CUTS[2]) / Math.sin(Math.acos(1 / Math.sqrt(5)))) / Math.cos((2 * Math.PI) / 5);
    expect(meet - r).toBeGreaterThan(0);
    expect((meet - r) * 60).toBeLessThan(3);
    expect(CUTS[0]).toBeGreaterThan(CUTS[1]);
    expect(CUTS[1]).toBeGreaterThan(CUTS[2]);
    expect(CUTS[0]).toBeLessThan(1);
  });

  it('turns every layer with order 5, and turns about one axis commute', () => {
    for (let f = 0; f < 12; f++) {
      for (const layer of [0, 1, 2, 3]) {
        const m: Move = { face: f, k: 1, layer };
        expect(signature(run([m]))).not.toBe(SOLVED);
        expect(signature(run([m, m, m, m, m]))).toBe(SOLVED);
      }
      const a: Move = { face: f, k: 1, layer: 1 };
      const b: Move = { face: opposite(f), k: 2, layer: 0 };
      const c: Move = { face: f, k: -1, layer: 0 };
      expect(signature(run([a, b, c]))).toBe(signature(run([c, b, a])));
    }
  });
});

describe('pieces', () => {
  it('has 12 centres, 360 small centre pieces, 30 edges, 120 wings, 20 corners: 61 stickers a face', () => {
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind), kind).toHaveLength(COUNT[kind]);
    expect(PIECE_COUNT).toBe(542);
    expect(STICKER_COUNT).toBe(732);
    for (let f = 0; f < 12; f++) {
      const on = PIECES.flatMap((p) => p.stickers.filter((s) => s.face === f).map(() => p.kind));
      expect(on, FACES[f].name).toHaveLength(61);
      // five of each small centre kind, and of the middle edges; ten of each wing
      for (const k of ['xinner', 'tinner', 'obliqueA', 'obliqueB', 'xouter', 'touter', 'edge', 'corner'] as const) {
        expect(on.filter((x) => x === k), `${FACES[f].name} ${k}`).toHaveLength(5);
      }
      for (const k of ['midwing', 'wing'] as const) expect(on.filter((x) => x === k), `${FACES[f].name} ${k}`).toHaveLength(10);
    }
    for (const p of PIECES) {
      expect(p.stickers).toHaveLength(p.kind === 'corner' ? 3 : ['edge', 'midwing', 'wing'].includes(p.kind) ? 2 : 1);
    }
  });

  it('with the core, fills the dodecahedron exactly', () => {
    const solid = polyhedronFromPlanes(SOLID_HALFSPACES)!;
    const core = polyhedronFromPlanes(FACES.map((f) => halfSpace(f.n, CUTS[0])))!;
    const sum = PIECES.reduce((v, p) => v + p.poly.volume, 0) + core.volume;
    expect(sum / solid.volume).toBeCloseTo(1, 6);
  });

  it('has no other cell: whatever does not reach the surface lies inside the core', () => {
    const all = cells(CUTS, false);
    const surface = all.filter((c) => c.faces.some((f) => Math.abs(f.plane.d - 1) < 1e-9));
    expect(surface).toHaveLength(PIECE_COUNT);
    for (const c of all) {
      if (surface.includes(c)) continue;
      for (const f of FACES) expect(Math.abs(dot(f.n, c.centroid))).toBeLessThan(CUTS[0]);
    }
    // below 1/φ the third cuts of two neighbours cross inside the face and 30 more pieces appear
    expect(cells([CUTS[0], CUTS[1], 0.61]).length).toBe(PIECE_COUNT + 30);
  });

  it('puts every piece wholly inside one slab of every axis, so no turn ever cuts through a piece', () => {
    const bounds = [Infinity, CUTS[0], CUTS[1], CUTS[2], -CUTS[2], -CUTS[1], -CUTS[0], -Infinity];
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

  it('a face layer holds 61 pieces, the second layer 30, the third 30', () => {
    const count = (layer: number) => TeraminxState.solved().members({ face: faceIndex('F'), layer }).length;
    expect(count(0)).toBe(61 + 0);
    expect([count(1), count(2)]).toEqual([30, 30]);
  });

  it('the two oblique kinds are mirror images that no turn exchanges', () => {
    const s = TeraminxState.solved();
    for (const m of scrambleMoves(seeded(2))) s.apply(m);
    // every oblique is now where an oblique of its own kind started
    PIECES.forEach((p, i) => {
      if (!p.kind.startsWith('oblique')) return;
      const at = s.point(i);
      const home = PIECES.find((q) => Math.hypot(at[0] - q.rep[0], at[1] - q.rep[1], at[2] - q.rep[2]) < 1e-6)!;
      expect(home.kind).toBe(p.kind);
    });
  });
});

describe('moves', () => {
  it('a random walk and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 400; i++) {
      walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)], layer: Math.floor(rng() * 4) });
    }
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(SOLVED);
    expect(s.isSolved()).toBe(true);
  });

  it('face and slice turns never move a face centre; a middle-layer turn carries the ten around the axis', () => {
    const s = run(scrambleMoves(seeded(9)));
    PIECES.forEach((p, i) => {
      if (p.kind === 'centre') expect(faceOfPoint(s.point(i)), `centre ${i}`).toBe(faceOfPoint(p.rep));
    });
    const m = run(parseSequence('4R'));
    expect(PIECES.filter((p, i) => p.kind === 'centre' && faceOfPoint(m.point(i)) !== faceOfPoint(p.rep))).toHaveLength(10);
    expect(m.isSolved()).toBe(false);
  });
});

describe('notation', () => {
  it('reads faces and counts', () => {
    expect(parseSequence("U R2 BR' DBL3 L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "L'"]);
    expect(parseSequence('B R').map(formatMove)).toEqual(['B', 'R']);
    expect(parseSequence('BR').map(formatMove)).toEqual(['BR']);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(parseSequence("2R 2DBL' 3R 4BR 1F2 R2 2R").map(formatMove)).toEqual(['2R', "2DBL'", '3R', '4BR', 'F2', 'R2', '2R']);
    expect(parseSequence('[2R, U]').map(formatMove)).toEqual(['2R', 'U', "2R'", "U'"]);
    expect(parseSequence('[R, U]').map(formatMove)).toEqual(['R', 'U', "R'", "U'"]);
    expect(parseSequence("(R U)'").map(formatMove)).toEqual(["U'", "R'"]);
  });

  it('refuses wide, whole-puzzle and Pochmann moves, and whatever else it cannot read', () => {
    for (const bad of ['5R', 'r', 'Rw', '3Rw', '2r', 'y', "y2'", 'R++', 'D--', 'r+', 'BR++', 'Q', '(R U', 'R U)', '[R, U, F]']) {
      expect(() => parseSequence(bad), bad).toThrow();
    }
    expect(() => parseSequence('R Rw')).toThrow(/no r, Rw, y or R\+\+/);
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let f = 0; f < 12; f++) {
      for (const k of [-2, -1, 1, 2]) {
        for (const layer of [0, 1, 2, 3]) {
          const m: Move = { face: f, k, layer };
          expect(parseSequence(formatMove(m)), formatMove(m)).toEqual([m]);
        }
      }
    }
  });

  it('undoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = TeraminxState.solved();
    for (const m of parseSequence("R U 2F' DBL2 3BR2' D")) {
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
  const moved = (s: TeraminxState) => Object.fromEntries(Object.entries(offSlot(s)).filter(([, n]) => n > 0));
  const example = (name: string) => parseSequence(EXAMPLES.find((e) => e.name === name)!.text);

  it('all parse; the sexy move has order 6, and the commutator moves only corners, edges and wings', () => {
    for (const e of EXAMPLES) expect(() => parseSequence(e.text), e.name).not.toThrow();
    const sexy = example('Sexy move');
    const s = TeraminxState.solved();
    for (let n = 1; n <= 6; n++) {
      for (const m of sexy) s.apply(m);
      expect(s.isSolved(), `after ${n}`).toBe(n === 6);
    }
    expect(run(example('Sexy ×6')).isSolved()).toBe(true);
    expect(moved(run(example('Commutator')))).toEqual({ edge: 3, midwing: 6, wing: 6, corner: 4 });
  });

  it('the slice commutators move only centre pieces and one kind of wing', () => {
    expect(moved(run(example('Slice commutator')))).toEqual({ obliqueA: 3, obliqueB: 3, xouter: 5, touter: 3, wing: 5 });
    expect(moved(run(example('Third-layer commutator')))).toEqual({ xinner: 5, tinner: 3, obliqueA: 3, obliqueB: 3, midwing: 5 });
  });
});

describe('scramble', () => {
  it('is lines of random face and slice turns; a run about one axis never turns a layer twice', () => {
    const lines = scrambleLines(seeded(11));
    expect(lines.length).toBeGreaterThanOrEqual(10);
    const all = lines.flat();
    for (const line of lines) expect(line).toHaveLength(MOVES_PER_LINE);
    expect(new Set(all.map((m) => m.layer))).toEqual(new Set([0, 1, 2]));
    const axis = (f: number) => Math.min(f, opposite(f));
    let run: string[] = [];
    all.forEach((m, i) => {
      expect([-2, -1, 1, 2]).toContain(m.k);
      expect([0, 1, 2]).toContain(m.layer);
      if (i === 0 || axis(m.face) !== axis(all[i - 1].face)) run = [];
      expect(run).not.toContain(`${m.face}:${m.layer}`);
      run.push(`${m.face}:${m.layer}`);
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

  it('mixes: most stickers end off their face, and every kind of piece but the face centres is moved', () => {
    let wrong = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers() / STICKER_COUNT / 6;
      const off = offSlot(s);
      for (const k of PIECE_KINDS) if (k !== 'centre') expect(off[k] / COUNT[k], k).toBeGreaterThan(0.7);
    }
    // tools/teraminx/mixing.gen.ts: 89% on the plateau (best way of holding the puzzle)
    expect(wrong).toBeGreaterThan(0.85);
  });
});
